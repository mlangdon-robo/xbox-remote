import { BaseModule, ModuleScreen, ModuleService, System, logger } from 'dart-api';
import MainScreen from './MainScreen';
import XboxRemoteScreen from './UserCommand/XboxRemoteScreen';
import XboxRemoteService from './UserCommand/XboxRemoteService';

(() => {
    System.registerModuleMainClassCreator((packageInfo) => new XboxModule(packageInfo));
})();

class XboxModule extends BaseModule {
    getModuleScreen(componentId: string): typeof ModuleScreen | null {
        logger.debug(`getModuleScreen: ${this.packageInfo.packageName}, ${componentId}`);
        if (componentId === 'MainScreen') {
            return MainScreen;
        }
        if (componentId === 'xbox_remote') {
            return XboxRemoteScreen;
        }
        return null;
    }

    getModuleService(componentId: string): typeof ModuleService | null {
        logger.debug(`getModuleService: ${this.packageInfo.packageName}, ${componentId}`);
        if (componentId === 'xbox_remote') {
            return XboxRemoteService;
        }
        return null;
    }
}
