/*
 BSD 3-Clause License
 Copyright (c) 2023, Doosan Robotics Inc.
 Packaging script adapted from the DART user-command sample.
*/
/* eslint-disable no-undef */
/* eslint-disable @typescript-eslint/no-var-requires */
const path = require('path');
const https = require('https');
const fs = require('fs-extra');
const AdmZip = require('adm-zip');
const { EsbuildPlugin } = require('esbuild-loader');
const WebpackObfuscator = require('webpack-obfuscator');

const rootManifestFileName = 'manifest.json';
const rootManifest = require(`../${rootManifestFileName}`);
const packageName = rootManifest.packageName;
const assetDir = 'assets';
const drscModulePkgFileName = rootManifest.drscModulePackageFile;
const drcfModulePkgFileName = rootManifest.drcfModulePackageFile;

const manifestFileName = 'manifest.json';
const manifest = require(`./${manifestFileName}`);

const rootDir = path.join(__dirname, '../');
const buildDir = path.join(__dirname, 'build');
const buildPkgDir = path.join(buildDir, packageName);
const outputDir = path.join(__dirname, 'output');
const outputPkgDir = path.join(outputDir, packageName);

function copy(fileName, fromDir, toDir) {
    if (fileName && fileName.trim().length > 0 && fs.existsSync(path.join(fromDir, fileName))) {
        fs.copySync(path.join(fromDir, fileName), path.join(toDir, fileName));
    }
}

function copyToDirPath(fileName, fromDir, toDirPath) {
    if (fileName && fileName.trim().length > 0 && fs.existsSync(path.join(fromDir, fileName))) {
        fs.copySync(path.join(fromDir, fileName), toDirPath);
    }
}

function remove(fileName, fromDir) {
    if (fileName && fileName.trim().length > 0 && fs.existsSync(path.join(fromDir, fileName))) {
        fs.removeSync(path.join(fromDir, fileName));
    }
}

// The pendant rejects a module that has no .certificate ("Forgery has been
// detected"). DART IDE obtains that file from Doosan's module signing service.
const SIGN_DM_URL = new URL('https://store-encrypted-server.drdart.io/api/v1/sercurity/sign-dm-file');

function signModulePackage(dmPath) {
    const boundary = `----dartmodule${Date.now()}`;
    const filename = path.basename(dmPath);
    const file = fs.readFileSync(dmPath);
    const body = Buffer.concat([
        Buffer.from(
            `--${boundary}\r\nContent-Disposition: form-data; name="packageName"\r\n\r\n${packageName}\r\n` +
            `--${boundary}\r\nContent-Disposition: form-data; name="eventName"\r\n\r\nDART_PLATFORM_REQUEST_SIGN_FILE\r\n` +
            `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${filename}"\r\nContent-Type: application/octet-stream\r\n\r\n`,
        ),
        file,
        Buffer.from(`\r\n--${boundary}--\r\n`),
    ]);

    return new Promise((resolve, reject) => {
        const req = https.request(
            {
                hostname: SIGN_DM_URL.hostname,
                path: SIGN_DM_URL.pathname,
                method: 'POST',
                headers: {
                    'Content-Type': `multipart/form-data; boundary=${boundary}`,
                    'Content-Length': body.length,
                },
            },
            (res) => {
                const chunks = [];
                res.on('data', (chunk) => chunks.push(chunk));
                res.on('end', () => {
                    const signed = Buffer.concat(chunks);
                    if (res.statusCode !== 200 && res.statusCode !== 201) {
                        reject(new Error(`Module signing failed (${res.statusCode}): ${signed.slice(0, 300).toString()}`));
                        return;
                    }
                    if (signed.length < 4 || signed[0] !== 0x50 || signed[1] !== 0x4b) {
                        reject(new Error('Module signing did not return a package'));
                        return;
                    }
                    fs.writeFileSync(dmPath, signed);
                    console.log(`Signed ${dmPath} (${signed.length} bytes).`);
                    resolve();
                });
            },
        );
        req.on('error', reject);
        req.write(body);
        req.end();
    });
}

class PackagingModulePackage {
    async packDrscModulePackage() {
        copyToDirPath('src/assets', __dirname, path.join(buildPkgDir, 'assets'));
        copy(manifestFileName, __dirname, buildPkgDir);

        const zip = new AdmZip();
        zip.addLocalFolder(buildPkgDir);
        const dstName = path.join(buildDir, drscModulePkgFileName);
        await zip.writeZipPromise(dstName);
        console.log(`Successfully compress ${buildPkgDir} to ${dstName}.`);
    }

    async packTotalModulePackage() {
        copy(assetDir, rootDir, outputPkgDir);
        copy(rootManifestFileName, rootDir, outputPkgDir);
        copy(drscModulePkgFileName, buildDir, outputPkgDir);
        copy(drcfModulePkgFileName, rootDir, outputPkgDir);

        const zip = new AdmZip();
        zip.addLocalFolder(outputPkgDir);
        const dstName = path.join(outputDir, `${packageName}_${rootManifest.version}.dm`);
        await zip.writeZipPromise(dstName);
        remove(packageName, outputDir);
        console.log(`Successfully compress ${outputPkgDir} to ${dstName}.`);
        await signModulePackage(dstName);
    }

    apply(compiler) {
        compiler.hooks.beforeCompile.tap('PackagingModulePackage', () => {
            remove(packageName, outputDir);
            remove(`${packageName}.dm`, outputDir);
        });
        compiler.hooks.done.tapPromise('PackagingModulePackage', async (stats) => {
            if (stats.hasErrors()) {
                return;
            }
            await this.packDrscModulePackage();
            await this.packTotalModulePackage();
        });
    }
}

module.exports = {
    entry: {
        bundle: './src/index.tsx',
    },
    output: {
        path: buildPkgDir,
        filename: manifest.main,
    },
    resolve: {
        extensions: ['.js', '.jsx', '.ts', '.tsx', '.mjs', '.mjsx', '.css', '.scss', '.sass', '.svg', '.json'],
    },
    plugins: [new PackagingModulePackage(), new WebpackObfuscator({ rotateStringArray: true })],
    optimization: {
        minimizer: [
            new EsbuildPlugin({
                target: 'es2015',
            }),
        ],
    },
    module: {
        rules: [
            {
                test: /\.[t]sx?$/,
                loader: 'esbuild-loader',
                options: {
                    target: 'es2015',
                },
            },
            {
                test: /\.(c|sc|sa)ss$/,
                use: [
                    {
                        loader: 'style-loader',
                        options: {
                            attributes: {
                                id: `module_${packageName}`,
                            },
                        },
                    },
                    {
                        loader: 'css-loader',
                        options: {
                            modules: {
                                localIdentHashSalt: `module_${packageName}`,
                            },
                        },
                    },
                    'sass-loader',
                ],
            },
            {
                test: /\.(png|jpe?g|gif)$/i,
                type: 'asset/resource',
                generator: {
                    filename: 'assets/images/[name][ext]',
                },
            },
            {
                test: /\.svg$/i,
                type: 'asset',
                resourceQuery: /url/,
            },
            {
                test: /\.svg$/i,
                issuer: /\.[jt]sx?$/,
                resourceQuery: { not: [/url/] },
                use: ['@svgr/webpack'],
            },
            {
                test: /\.json$/,
                use: ['json-loader'],
                type: 'javascript/auto',
            },
            {
                test: /\.drl$/i,
                type: 'asset/resource',
                generator: {
                    filename: 'assets/drl/[name][ext]',
                },
            },
        ],
    },
};
