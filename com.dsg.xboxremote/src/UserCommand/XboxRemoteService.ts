import {
    Context,
    IDartFileSystem,
    IModuleChannel,
    IProgramManager,
    ModuleContext,
    ModuleService,
    ProgramSaveMode,
    logger,
} from 'dart-api';
import Database from '../DatabaseManager';
import { buildGlobals, commandSummary, drlBool, explainSettings, validityOf } from '../settings';
import { CHANNEL_GEN_COMMAND_CALL, CHANNEL_REQ_TO_SAVE_COMMANDS_DEF_AS_SUB_PROGRAM } from './ChannelConstants';
import drlPath from './XboxRemote.drl';

export default class XboxRemoteService extends ModuleService {
    private db: Database;

    protected constructor(context: ModuleContext) {
        super(context);
        this.db = Database.getInstance(this.moduleContext);
    }

    onBind(message: unknown, channel: IModuleChannel): boolean {
        const programManager = this.moduleContext.getSystemManager(Context.PROGRAM_MANAGER) as IProgramManager;
        const fileSystem = this.moduleContext.getSystemLibrary(Context.DART_FILE_SYSTEM) as IDartFileSystem;

        channel.receive(CHANNEL_REQ_TO_SAVE_COMMANDS_DEF_AS_SUB_PROGRAM, async ({ programName }) => {
            try {
                const settings = await this.db.getDataAll();
                const problem = explainSettings(settings);
                if (problem) {
                    logger.error(`[XboxRemote] settings rejected: ${problem}`);
                    channel.send(CHANNEL_REQ_TO_SAVE_COMMANDS_DEF_AS_SUB_PROGRAM, false);
                    return;
                }
                const drl = await fileSystem.readFile(this.moduleContext, drlPath);
                const subProgram = `${buildGlobals(settings)}${drl}`;
                const result = await programManager.saveSubProgram(ProgramSaveMode.SAVE, programName, subProgram);
                channel.send(CHANNEL_REQ_TO_SAVE_COMMANDS_DEF_AS_SUB_PROGRAM, result);
            } catch (error) {
                const detail = error instanceof Error ? error.message : String(error);
                logger.error(`[XboxRemote] save sub program failed: ${detail}`);
                channel.send(CHANNEL_REQ_TO_SAVE_COMMANDS_DEF_AS_SUB_PROGRAM, false);
            }
        });

        channel.receive(CHANNEL_GEN_COMMAND_CALL, async ({ componentId, data }) => {
            if (componentId !== 'xbox_remote') {
                return;
            }
            try {
                const settings = await this.db.getDataAll();
                const validity = validityOf(settings);
                const moveHome = typeof data?.moveHome === 'boolean' ? data.moveHome : settings.moveHome;
                const response = {
                    data,
                    validity,
                    summary: commandSummary(settings, moveHome),
                    command: `xbox_remote_start(${drlBool(moveHome)})`,
                };
                channel.send(CHANNEL_GEN_COMMAND_CALL, response);
            } catch (error) {
                const detail = error instanceof Error ? error.message : String(error);
                logger.error(`[XboxRemote] gen_command_call failed: ${detail}`);
                channel.send(CHANNEL_GEN_COMMAND_CALL, {
                    data,
                    validity: -1,
                    summary: 'Xbox remote settings error',
                    command: 'xbox_remote_start(False)',
                });
            }
        });

        return true;
    }
}
