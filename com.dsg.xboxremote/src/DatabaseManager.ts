import { Context, IDartDatabase, ModuleContext, logger } from 'dart-api';
import { InitialXboxSettings, XboxSettings } from './settings';

export const TABLE_NAME = 'table_xbox_remote_settings';
export const TABLE_COLUMN_SETTINGS = 'settings';

export default class Database {
    private static instance: Database | null = null;
    private static currentModuleContext: ModuleContext | null = null;
    private db: IDartDatabase | null;
    private initializationPromise: Promise<boolean>;
    private moduleContext: ModuleContext;

    private constructor(moduleContext: ModuleContext) {
        this.moduleContext = moduleContext;
        this.db = moduleContext.getSystemLibrary(Context.DART_DATABASE) as IDartDatabase;
        this.initializationPromise = this.initialize();
    }

    public static getInstance(moduleContext: ModuleContext): Database {
        if (Database.instance && Database.currentModuleContext !== moduleContext) {
            Database.instance = null;
        }
        if (!Database.instance) {
            Database.currentModuleContext = moduleContext;
            Database.instance = new Database(moduleContext);
        }
        return Database.instance;
    }

    private initialize = async (): Promise<boolean> => {
        if (!this.db) {
            return false;
        }
        const hasTable = await this.db.hasTable(TABLE_NAME);
        if (hasTable) {
            return true;
        }
        const created = await this.db.createTable(TABLE_NAME, [TABLE_COLUMN_SETTINGS], false);
        if (!created) {
            logger.error('[XboxRemote] createTable failed');
            return false;
        }
        const inserted = await this.db.insert(TABLE_NAME, [JSON.stringify(InitialXboxSettings)]);
        logger.debug(`[XboxRemote] insert initial settings: ${inserted}`);
        return inserted;
    };

    public getDataAll = async (): Promise<XboxSettings> => {
        await this.initializationPromise;
        if (!this.db) {
            return { ...InitialXboxSettings, homeJoints: [...InitialXboxSettings.homeJoints] };
        }
        const result = await this.db.query(TABLE_NAME, [TABLE_COLUMN_SETTINGS], {});
        if (!result || result.length === 0 || !result[0].data?.settings) {
            return { ...InitialXboxSettings, homeJoints: [...InitialXboxSettings.homeJoints] };
        }
        const stored = JSON.parse(result[0].data.settings) as Partial<XboxSettings>;
        return {
            ...InitialXboxSettings,
            ...stored,
            homeJoints:
                Array.isArray(stored.homeJoints) && stored.homeJoints.length === 6
                    ? stored.homeJoints.map((joint) => Number(joint))
                    : [...InitialXboxSettings.homeJoints],
        };
    };

    public saveDataAll = async (data: XboxSettings): Promise<boolean> => {
        await this.initializationPromise;
        if (!this.db) {
            return false;
        }
        const payload = {
            [TABLE_COLUMN_SETTINGS]: JSON.stringify(data),
        };
        const updated = await this.db.update(TABLE_NAME, {}, payload);
        if (updated) {
            return true;
        }
        return this.db.insert(TABLE_NAME, [JSON.stringify(data)]);
    };
}
