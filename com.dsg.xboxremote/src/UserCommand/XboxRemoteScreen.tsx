import { IModuleChannel, Message, ModuleScreen, ModuleScreenProps, logger } from 'dart-api';
import React from 'react';
import { ThemeProvider } from '@mui/material/styles';
import { Alert, FormControlLabel, Switch, Typography } from '@mui/material';
import Database from '../DatabaseManager';
import { commandSummary, explainSettings, InitialXboxSettings, validityOf, XboxSettings } from '../settings';
import { CHANNEL_DATA_CHANGED, CHANNEL_GET_CURRENT_DATA } from './ChannelConstants';
import styles from './XboxRemoteScreen.scss';

interface ScreenState {
    moveHome: boolean;
    settings: XboxSettings;
    settingsLoaded: boolean;
}

export default class XboxRemoteScreen extends ModuleScreen {
    private channel = {} as IModuleChannel;
    private db: Database;

    constructor(props: ModuleScreenProps) {
        super(props);
        this.db = Database.getInstance(this.moduleContext);
        this.state = {
            moveHome: false,
            settings: {
                ...InitialXboxSettings,
                homeJoints: [...InitialXboxSettings.homeJoints],
            },
            settingsLoaded: false,
        } as ScreenState;
    }

    async componentDidMount(): Promise<void> {
        const saved = this.message?.data?.savedData as { moveHome?: boolean } | undefined;
        try {
            const settings = await this.db.getDataAll();
            const moveHome = typeof saved?.moveHome === 'boolean' ? saved.moveHome : settings.moveHome;
            this.setState({ settings, moveHome, settingsLoaded: true }, this.sendDataToTaskEditor);
        } catch (error) {
            const detail = error instanceof Error ? error.message : String(error);
            logger.error(`[XboxRemote] PIP load failed: ${detail}`);
            this.setState({ settingsLoaded: true }, this.sendDataToTaskEditor);
        }
    }

    onScreenVisible(visible: boolean): void {
        if (!visible) {
            return;
        }
        this.db
            .getDataAll()
            .then((settings) => {
                this.setState({ settings, settingsLoaded: true }, this.sendDataToTaskEditor);
            })
            .catch((error: unknown) => {
                const detail = error instanceof Error ? error.message : String(error);
                logger.error(`[XboxRemote] PIP refresh failed: ${detail}`);
            });
    }

    onBind(message: Message, channel: IModuleChannel): boolean {
        this.channel = channel;
        channel.receive(CHANNEL_GET_CURRENT_DATA, () => {
            channel.send(CHANNEL_GET_CURRENT_DATA, this.makeResponse());
        });
        return true;
    }

    private currentData = () => {
        const { moveHome } = this.state as ScreenState;
        return { moveHome };
    };

    private makeResponse = () => {
        const { settings, settingsLoaded, moveHome } = this.state as ScreenState;
        const validity = settingsLoaded ? validityOf(settings) : 0;
        return {
            data: this.currentData(),
            validity,
            summary: settingsLoaded ? commandSummary(settings, moveHome) : 'Xbox remote settings not loaded',
        };
    };

    private sendDataToTaskEditor = () => {
        if (!this.channel.send) {
            return;
        }
        this.channel.send(CHANNEL_DATA_CHANGED, this.makeResponse());
    };

    render() {
        const { settings, moveHome, settingsLoaded } = this.state as ScreenState;
        const problem = settingsLoaded ? explainSettings(settings) : 'Loading saved settings.';
        return (
            <ThemeProvider theme={this.systemTheme}>
                <div className={styles.root}>
                    <Typography variant="h6">Xbox Remote</Typography>
                    <Typography variant="body2">
                        This command homes if selected, then waits for the Xbox client. Limits, speed, TCP, and the
                        listen port come from the module screen. Save those settings before you run the task.
                    </Typography>
                    <FormControlLabel
                        control={
                            <Switch
                                checked={moveHome}
                                onChange={(event) => {
                                    this.setState({ moveHome: event.target.checked }, this.sendDataToTaskEditor);
                                }}
                            />
                        }
                        label="Move to the saved home joints before listening"
                    />
                    <Typography className={styles.command} variant="body2">
                        {`python pc/pc_xbox.py --ip ${settings.robotIp || '<controller-ip>'} --port ${Math.round(
                            settings.port,
                        )}`}
                    </Typography>
                    {problem ? <Alert severity="error">{problem}</Alert> : <Alert severity="success">Settings are ready.</Alert>}
                </div>
            </ThemeProvider>
        );
    }
}
