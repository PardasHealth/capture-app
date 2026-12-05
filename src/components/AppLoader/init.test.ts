import { describe, expect, it } from '@jest/globals';
import type { jest as JestAPI } from '@jest/globals';

declare const jest: typeof JestAPI;
import i18n from '@dhis2/d2-i18n';
import { CurrentLocaleData } from 'capture-core/utils/localeData/CurrentLocaleData';
import { getDateFnLocale } from './getDateFnLocale';
import { getMomentLocale } from './getMomentLocale';
import { initializeAsync } from './init';

jest.mock('@dhis2/d2-i18n', () => ({
    __esModule: true,
    default: {
        changeLanguage: jest.fn(),
        setDefaultNamespace: jest.fn(),
        t: jest.fn(),
    },
}));
jest.mock('capture-core/metaDataStoreLoaders', () => ({
    loadMetaData: jest.fn(),
    cacheSystemSettings: jest.fn(),
}));
jest.mock('capture-core/metaDataMemoryStoreBuilders', () => ({
    buildMetaDataAsync: jest.fn(),
    buildSystemSettingsAsync: jest.fn(),
}));
jest.mock('capture-core/storageControllers', () => ({
    initStorageControllers: jest.fn(),
}));
jest.mock('capture-core/rules/rulesEngine', () => ({
    initRulesEngine: jest.fn(),
}));
jest.mock('./getDateFnLocale', () => ({
    getDateFnLocale: jest.fn(async () => ({})),
}));
jest.mock('./getMomentLocale', () => ({
    getMomentLocale: jest.fn(async () => ({})),
}));

describe('Capture locale initialization', () => {
    it.each([
        ['fa', 'fa'],
        ['fa-IR', 'fa'],
        ['fa_IR', 'fa'],
        ['en', 'en'],
        ['fr', 'fr'],
        [undefined, 'en'],
    ])('initializes %s as %s before translating calendar labels', async (requested, expected) => {
        jest.clearAllMocks();
        let activeLanguage = 'initial';
        let releaseLanguage: () => void = () => {};
        let notifyStarted: () => void = () => {};
        const started = new Promise<void>(resolve => { notifyStarted = resolve; });
        const pending = new Promise<void>(resolve => { releaseLanguage = resolve; });
        const changeLanguage = (i18n as any).changeLanguage as ReturnType<typeof jest.fn>;
        changeLanguage.mockImplementation(async (language: string) => {
            notifyStarted();
            await pending;
            activeLanguage = language;
        });
        (i18n.t as ReturnType<typeof jest.fn>).mockImplementation((key: string) => {
            expect(activeLanguage).toBe(expected);
            return key === 'Today' && activeLanguage === 'fa' ? 'امروز' : key;
        });
        const initialization = initializeAsync({
            onCacheExpired: jest.fn(),
            querySingleResource: jest.fn(async ({ resource }) => (
                resource === 'me'
                    ? { id: 'test-user', settings: { keyUiLocale: requested, keyDbLocale: 'en' } }
                    : {}
            )),
            serverVersion: {},
            baseUrl: 'http://localhost',
        });
        await Promise.race([started, initialization.then(() => {
            throw new Error('Initialization completed without changing language');
        })]);
        try {
            expect(getMomentLocale).not.toHaveBeenCalled();
            expect(getDateFnLocale).not.toHaveBeenCalled();
            expect(i18n.t).not.toHaveBeenCalled();
        } finally {
            releaseLanguage();
            await initialization;
        }
        expect(changeLanguage).toHaveBeenLastCalledWith(expected);
        expect((i18n as any).setDefaultNamespace).toHaveBeenLastCalledWith('default');
        expect(CurrentLocaleData.get().todayLabelLong).toBe(expected === 'fa' ? 'امروز' : 'Today');
    });
});
