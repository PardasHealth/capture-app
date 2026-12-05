import { describe, expect, it, jest } from '@jest/globals';
import i18n from '@dhis2/d2-i18n';
import { CurrentLocaleData } from 'capture-core/utils/localeData/CurrentLocaleData';
import { getDateFnLocale } from './getDateFnLocale';
import { getMomentLocale } from './getMomentLocale';
import { initializeAsync } from './init';

jest.mock('@dhis2/d2-i18n', () => ({
    __esModule: true,
    default: {
        changeLanguage: require('@jest/globals').jest.fn(),
        setDefaultNamespace: require('@jest/globals').jest.fn(),
        t: require('@jest/globals').jest.fn(),
    },
}));
jest.mock('capture-core/metaDataStoreLoaders', () => ({
    loadMetaData: require('@jest/globals').jest.fn(),
    cacheSystemSettings: require('@jest/globals').jest.fn(),
}));
jest.mock('capture-core/metaDataMemoryStoreBuilders', () => ({
    buildMetaDataAsync: require('@jest/globals').jest.fn(),
    buildSystemSettingsAsync: require('@jest/globals').jest.fn(),
}));
jest.mock('capture-core/storageControllers', () => ({
    initStorageControllers: require('@jest/globals').jest.fn(),
}));
jest.mock('capture-core/rules/rulesEngine', () => ({
    initRulesEngine: require('@jest/globals').jest.fn(),
}));
jest.mock('./getDateFnLocale', () => ({
    getDateFnLocale: require('@jest/globals').jest.fn(async () => ({})),
}));
jest.mock('./getMomentLocale', () => ({
    getMomentLocale: require('@jest/globals').jest.fn(async () => ({})),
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
        changeLanguage.mockImplementation(async (language: unknown) => {
            if (typeof language !== 'string') {
                throw new TypeError('Expected a language string');
            }
            notifyStarted();
            await pending;
            activeLanguage = language;
        });
        (i18n.t as ReturnType<typeof jest.fn>).mockImplementation((key: unknown) => {
            if (typeof key !== 'string') {
                throw new TypeError('Expected a translation key');
            }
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
