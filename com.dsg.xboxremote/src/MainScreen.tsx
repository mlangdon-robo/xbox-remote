import { ModuleScreen, ModuleScreenProps, logger } from 'dart-api';
import React from 'react';
import { ThemeProvider } from '@mui/material/styles';
import { Alert, Button, Checkbox, FormControlLabel, TextField, Typography } from '@mui/material';
import Database from './DatabaseManager';
import { explainSettings, InitialXboxSettings, XboxSettings } from './settings';
import styles from './index.scss';

interface MainState {
    settings: XboxSettings;
    status: string;
}

function Field(props: { label: string; value: number; onChange: (value: string) => void }) {
    return (
        <TextField
            label={props.label}
            type="number"
            size="small"
            fullWidth
            value={Number.isFinite(props.value) ? props.value : ''}
            onChange={(event) => props.onChange(event.target.value)}
        />
    );
}

export default class MainScreen extends ModuleScreen {
    private db: Database;

    constructor(props: ModuleScreenProps) {
        super(props);
        this.db = Database.getInstance(this.moduleContext);
        this.state = {
            settings: {
                ...InitialXboxSettings,
                homeJoints: [...InitialXboxSettings.homeJoints],
            },
            status: '',
        } as MainState;
    }

    async componentDidMount(): Promise<void> {
        try {
            const settings = await this.db.getDataAll();
            this.setState({ settings, status: '' });
        } catch (error) {
            const detail = error instanceof Error ? error.message : String(error);
            logger.error(`[XboxRemote] load settings failed: ${detail}`);
            this.setState({ status: 'Could not load saved settings. Showing defaults.' });
        }
    }

    private updateSettings = (patch: Partial<XboxSettings>) => {
        this.setState((prev: MainState) => ({
            settings: { ...prev.settings, ...patch },
            status: '',
        }));
    };

    private setNumber = (key: keyof XboxSettings, raw: string) => {
        this.updateSettings({ [key]: raw === '' ? Number.NaN : Number(raw) } as Partial<XboxSettings>);
    };

    private setJoint = (index: number, raw: string) => {
        this.setState((prev: MainState) => {
            const homeJoints = [...prev.settings.homeJoints];
            homeJoints[index] = raw === '' ? Number.NaN : Number(raw);
            return { settings: { ...prev.settings, homeJoints }, status: '' };
        });
    };

    private save = async () => {
        const { settings } = this.state as MainState;
        const problem = explainSettings(settings);
        if (problem) {
            this.setState({ status: problem });
            return;
        }
        const saved = await this.db.saveDataAll(settings);
        this.setState({ status: saved ? 'Settings saved.' : 'Could not save settings.' });
    };

    render() {
        const { settings, status } = this.state as MainState;
        const problem = explainSettings(settings);
        return (
            <ThemeProvider theme={this.systemTheme}>
                <div className={styles.root}>
                    <div className={styles.header}>
                        <Typography variant="h5">Xbox Remote</Typography>
                        <Typography variant="body2">
                            Hold a button and the robot moves toward that workspace limit. Release the button and the
                            motion stops. Run the task command, then start the PC client against the controller IP.
                        </Typography>
                    </div>
                    <Alert severity="warning">
                        A held direction drives to the limit at the speed below. Clear the cell and confirm each limit
                        before the first run. Move to home stays off until you teach a joint pose for this robot.
                    </Alert>

                    <div className={styles.section}>
                        <Typography variant="h6">Connection</Typography>
                        <div className={styles.fields}>
                            <Field label="Listen port" value={settings.port} onChange={(value) => this.setNumber('port', value)} />
                            <TextField
                                label="Controller IP for the PC"
                                size="small"
                                fullWidth
                                value={settings.robotIp}
                                onChange={(event) => this.updateSettings({ robotIp: event.target.value })}
                            />
                        </div>
                        <Typography variant="body2">
                            {`python pc/pc_xbox.py --ip ${settings.robotIp || '<controller-ip>'} --port ${
                                Number.isFinite(settings.port) ? Math.round(settings.port) : 9225
                            }`}
                        </Typography>
                    </div>

                    <div className={styles.section}>
                        <Typography variant="h6">Speed</Typography>
                        <div className={styles.fields}>
                            <Field
                                label="Speed %"
                                value={settings.speedPerc}
                                onChange={(value) => this.setNumber('speedPerc', value)}
                            />
                            <Field label="Velocity mm/s" value={settings.vMax} onChange={(value) => this.setNumber('vMax', value)} />
                            <Field
                                label="Acceleration mm/s²"
                                value={settings.aMax}
                                onChange={(value) => this.setNumber('aMax', value)}
                            />
                        </div>
                    </div>

                    <div className={styles.section}>
                        <Typography variant="h6">Workspace limits (base, mm / deg)</Typography>
                        <div className={styles.fields}>
                            <Field label="X min" value={settings.xMin} onChange={(value) => this.setNumber('xMin', value)} />
                            <Field label="X max" value={settings.xMax} onChange={(value) => this.setNumber('xMax', value)} />
                            <Field label="Y min" value={settings.yMin} onChange={(value) => this.setNumber('yMin', value)} />
                            <Field label="Y max" value={settings.yMax} onChange={(value) => this.setNumber('yMax', value)} />
                            <Field label="Z min" value={settings.zMin} onChange={(value) => this.setNumber('zMin', value)} />
                            <Field label="Z max" value={settings.zMax} onChange={(value) => this.setNumber('zMax', value)} />
                            <Field label="Roll min" value={settings.rMin} onChange={(value) => this.setNumber('rMin', value)} />
                            <Field label="Roll max" value={settings.rMax} onChange={(value) => this.setNumber('rMax', value)} />
                            <Field label="Pitch min" value={settings.tMin} onChange={(value) => this.setNumber('tMin', value)} />
                            <Field label="Pitch max" value={settings.tMax} onChange={(value) => this.setNumber('tMax', value)} />
                            <Field
                                label="Look distance mm"
                                value={settings.lookDistance}
                                onChange={(value) => this.setNumber('lookDistance', value)}
                            />
                        </div>
                        <FormControlLabel
                            control={
                                <Checkbox
                                    checked={settings.fixedOrientation}
                                    onChange={(event) => this.updateSettings({ fixedOrientation: event.target.checked })}
                                />
                            }
                            label="Keep the tool aimed at a point ahead of the current tool Z while jogging X, Y, and Z"
                        />
                    </div>

                    <div className={styles.section}>
                        <Typography variant="h6">Tool and home</Typography>
                        <FormControlLabel
                            control={
                                <Checkbox
                                    checked={settings.applyTcp}
                                    onChange={(event) => this.updateSettings({ applyTcp: event.target.checked })}
                                />
                            }
                            label="Apply TCP before listening"
                        />
                        <div className={styles.fields}>
                            <TextField
                                label="TCP name"
                                size="small"
                                fullWidth
                                value={settings.tcpName}
                                onChange={(event) => this.updateSettings({ tcpName: event.target.value })}
                            />
                        </div>
                        <FormControlLabel
                            control={
                                <Checkbox
                                    checked={settings.moveHome}
                                    onChange={(event) => this.updateSettings({ moveHome: event.target.checked })}
                                />
                            }
                            label="Default the task command to move home before listening"
                        />
                        <div className={styles.fields}>
                            {settings.homeJoints.map((joint, index) => (
                                <Field
                                    key={`j${index + 1}`}
                                    label={`J${index + 1}`}
                                    value={joint}
                                    onChange={(value) => this.setJoint(index, value)}
                                />
                            ))}
                            <Field
                                label="Home vel deg/s"
                                value={settings.homeVel}
                                onChange={(value) => this.setNumber('homeVel', value)}
                            />
                            <Field
                                label="Home acc deg/s²"
                                value={settings.homeAcc}
                                onChange={(value) => this.setNumber('homeAcc', value)}
                            />
                        </div>
                        <FormControlLabel
                            control={
                                <Checkbox
                                    checked={settings.enableCrazyZoom}
                                    onChange={(event) => this.updateSettings({ enableCrazyZoom: event.target.checked })}
                                />
                            }
                            label="Allow Start to run the fast relative zoom cycle"
                        />
                    </div>

                    <div className={styles.section}>
                        <Typography variant="h6">Controller</Typography>
                        <table className={styles.map}>
                            <tbody>
                                <tr>
                                    <td>D-pad</td>
                                    <td>Up / down moves Z. Left / right moves Y.</td>
                                </tr>
                                <tr>
                                    <td>A / B</td>
                                    <td>A moves X toward X min. B moves X toward X max.</td>
                                </tr>
                                <tr>
                                    <td>LB / RB</td>
                                    <td>LB pitches toward pitch max. RB pitches toward pitch min.</td>
                                </tr>
                                <tr>
                                    <td>LT / RT</td>
                                    <td>Roll toward roll max / roll min, and sets pitch to 90 and yaw to 180.</td>
                                </tr>
                                <tr>
                                    <td>Back</td>
                                    <td>Toggle fixed aim.</td>
                                </tr>
                                <tr>
                                    <td>X / Y</td>
                                    <td>Decrease / increase speed by 10 percent.</td>
                                </tr>
                                <tr>
                                    <td>Start</td>
                                    <td>Fast zoom cycle, only when that option is saved on.</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>

                    {problem ? <Alert severity="error">{problem}</Alert> : null}
                    <div className={styles.actions}>
                        <Button variant="contained" onClick={() => void this.save()} disabled={Boolean(problem)}>
                            Save settings
                        </Button>
                        <Typography variant="body2">{status}</Typography>
                    </div>
                </div>
            </ThemeProvider>
        );
    }
}
