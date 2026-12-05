export interface XboxSettings {
    port: number;
    robotIp: string;
    speedPerc: number;
    vMax: number;
    aMax: number;
    xMin: number;
    xMax: number;
    yMin: number;
    yMax: number;
    zMin: number;
    zMax: number;
    rMin: number;
    rMax: number;
    tMin: number;
    tMax: number;
    lookDistance: number;
    fixedOrientation: boolean;
    enableCrazyZoom: boolean;
    applyTcp: boolean;
    tcpName: string;
    moveHome: boolean;
    homeJoints: number[];
    homeVel: number;
    homeAcc: number;
}

export const InitialXboxSettings: XboxSettings = {
    port: 9225,
    robotIp: '192.168.137.50',
    speedPerc: 50,
    vMax: 700,
    aMax: 700,
    xMin: 200,
    xMax: 800,
    yMin: -700,
    yMax: 700,
    zMin: 100,
    zMax: 800,
    rMin: -90,
    rMax: 90,
    tMin: 40,
    tMax: 180,
    lookDistance: 1000,
    fixedOrientation: true,
    enableCrazyZoom: false,
    applyTcp: false,
    tcpName: 'Camera',
    moveHome: false,
    homeJoints: [-174.5, 9.2, -101.7, -5.7, -42.7, 8.1],
    homeVel: 30,
    homeAcc: 60,
};

function finite(value: unknown): value is number {
    return typeof value === 'number' && Number.isFinite(value);
}

export function explainSettings(settings: XboxSettings | null | undefined): string | null {
    if (!settings) {
        return 'Settings have not been loaded.';
    }
    if (!finite(settings.port) || settings.port < 1 || settings.port > 65535) {
        return 'Listen port must be from 1 to 65535.';
    }
    if (!finite(settings.speedPerc) || settings.speedPerc < 1 || settings.speedPerc > 100) {
        return 'Speed percent must be from 1 to 100.';
    }
    if (!finite(settings.vMax) || settings.vMax <= 0 || !finite(settings.aMax) || settings.aMax <= 0) {
        return 'Linear velocity and acceleration must be greater than 0.';
    }
    if (!finite(settings.xMin) || !finite(settings.xMax) || settings.xMin >= settings.xMax) {
        return 'X min must be less than X max.';
    }
    if (!finite(settings.yMin) || !finite(settings.yMax) || settings.yMin >= settings.yMax) {
        return 'Y min must be less than Y max.';
    }
    if (!finite(settings.zMin) || !finite(settings.zMax) || settings.zMin >= settings.zMax) {
        return 'Z min must be less than Z max.';
    }
    if (!finite(settings.rMin) || !finite(settings.rMax) || settings.rMin >= settings.rMax) {
        return 'Roll min must be less than roll max.';
    }
    if (!finite(settings.tMin) || !finite(settings.tMax) || settings.tMin >= settings.tMax) {
        return 'Pitch min must be less than pitch max.';
    }
    if (!finite(settings.lookDistance) || settings.lookDistance <= 0) {
        return 'Look distance must be greater than 0.';
    }
    if (settings.applyTcp && !/^[A-Za-z_][A-Za-z0-9_]*$/.test(settings.tcpName || '')) {
        return 'TCP name must be a tool name already taught on the robot.';
    }
    if (!Array.isArray(settings.homeJoints) || settings.homeJoints.length !== 6) {
        return 'Home pose needs six joint values.';
    }
    if (settings.homeJoints.some((joint) => !finite(joint))) {
        return 'Home joint values must be numbers.';
    }
    if (!finite(settings.homeVel) || settings.homeVel <= 0 || !finite(settings.homeAcc) || settings.homeAcc <= 0) {
        return 'Home velocity and acceleration must be greater than 0.';
    }
    return null;
}

export function validityOf(settings: XboxSettings | null | undefined): number {
    const problem = explainSettings(settings);
    if (!settings) {
        return 0;
    }
    return problem ? -1 : 1;
}

export function drlNum(value: number): string {
    if (!Number.isFinite(value)) {
        throw new Error('DRL number is not finite');
    }
    const rounded = Math.round(value * 1000) / 1000;
    return String(rounded);
}

export function drlString(value: string): string {
    return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

export function drlBool(value: boolean): string {
    return value ? 'True' : 'False';
}

export function commandSummary(settings: XboxSettings, moveHome: boolean): string {
    return `Xbox port ${Math.round(settings.port)}, ${drlNum(settings.speedPerc)}%, home ${moveHome ? 'on' : 'off'}`;
}

export function buildGlobals(settings: XboxSettings): string {
    const home = settings.homeJoints.map((joint) => drlNum(joint)).join(', ');
    const lines = [
        'from DRCF import *',
        `Global_port = ${Math.round(settings.port)}`,
        `Global_speed_perc = ${drlNum(settings.speedPerc)}`,
        `Global_v_max = ${drlNum(settings.vMax)}`,
        `Global_a_max = ${drlNum(settings.aMax)}`,
        `Global_x_min = ${drlNum(settings.xMin)}`,
        `Global_x_max = ${drlNum(settings.xMax)}`,
        `Global_y_min = ${drlNum(settings.yMin)}`,
        `Global_y_max = ${drlNum(settings.yMax)}`,
        `Global_z_min = ${drlNum(settings.zMin)}`,
        `Global_z_max = ${drlNum(settings.zMax)}`,
        `Global_r_min = ${drlNum(settings.rMin)}`,
        `Global_r_max = ${drlNum(settings.rMax)}`,
        `Global_t_min = ${drlNum(settings.tMin)}`,
        `Global_t_max = ${drlNum(settings.tMax)}`,
        `Global_look_distance = ${drlNum(settings.lookDistance)}`,
        `Global_fixed = ${drlBool(settings.fixedOrientation)}`,
        `Global_enable_crazy_zoom = ${drlBool(settings.enableCrazyZoom)}`,
        `Global_apply_tcp = ${drlBool(settings.applyTcp)}`,
        `Global_tcp_name = ${drlString(settings.applyTcp ? settings.tcpName : '')}`,
        `Global_home = [${home}]`,
        `Global_home_vel = ${drlNum(settings.homeVel)}`,
        `Global_home_acc = ${drlNum(settings.homeAcc)}`,
    ];
    return `${lines.join('\r\n')}\r\n`;
}
