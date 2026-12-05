import i18n from '@dhis2/d2-i18n';
import { CurrentLocaleData } from 'capture-core/utils/localeData/CurrentLocaleData';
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
        let activeLanguage = 'initial';
        const changeLanguage = i18n.changeLanguage as jest.Mock;
        changeLanguage.mockImplementation(async (language: string) => {
            await Promise.resolve();
            activeLanguage = language;
        });
        (i18n.t as jest.Mock).mockImplementation((key: string) => {
            expect(activeLanguage).toBe(expected);
            return key === 'Today' && activeLanguage === 'fa' ? 'امروز' : key;
        });
        await initializeAsync({
            onCacheExpired: jest.fn(),
            querySingleResource: jest.fn(async ({ resource }) => (
                resource === 'me'
                    ? { id: 'test-user', settings: { keyUiLocale: requested, keyDbLocale: 'en' } }
                    : {}
            )),
            serverVersion: {},
            baseUrl: 'http://localhost',
        });
        expect(changeLanguage).toHaveBeenLastCalledWith(expected);
        expect(i18n.setDefaultNamespace).toHaveBeenLastCalledWith('default');
        expect(CurrentLocaleData.get().todayLabelLong).toBe(expected === 'fa' ? 'امروز' : 'Today');
    });
});
