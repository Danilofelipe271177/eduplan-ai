jest.mock(
  'react/jsx-runtime',
  () => ({
    jsx: (type, props, key) => ({ type, props: props || {}, key: key === undefined ? null : key }),
    jsxs: (type, props, key) => ({ type, props: props || {}, key: key === undefined ? null : key }),
    Fragment: 'Fragment',
  }),
  { virtual: true }
);

const { normalizeProvider, AiSettingsModal } = require('../app/static/js/components/AiSettingsModal.jsx');

function collectElements(node, out) {
  if (!node) return out;
  if (Array.isArray(node)) {
    node.forEach((child) => collectElements(child, out));
    return out;
  }
  if (typeof node === 'object' && node.props) {
    out.push(node);
    collectElements(node.props.children, out);
  }
  return out;
}

function renderModal(props) {
  const previousReact = global.React;
  global.React = {
    useState: (initial) => [typeof initial === 'function' ? initial() : initial, jest.fn()],
    useEffect: () => undefined,
    useRef: (value) => ({ current: value }),
    // Babel classic runtime compila JSX para React.createElement
    createElement: (type, props, ...children) => ({
      type,
      props: Object.assign({}, props, {
        children: children.length <= 1 ? children[0] : children,
      }),
      key: props && props.key !== undefined ? props.key : null,
    }),
    Fragment: 'Fragment',
  };
  try {
    return AiSettingsModal(
      Object.assign(
        {
          isAiSettingsModalOpen: true,
          setIsAiSettingsModalOpen: jest.fn(),
          aiSettings: { provider: 'auto' },
          setAiSettings: jest.fn(),
          showNotification: jest.fn(),
          authUser: null,
          loginRequired: false,
          onLoginClick: jest.fn(),
          onLogout: jest.fn(),
          onTestChromeAI: jest.fn(),
          chromeAiStatus: null,
          isTestingAi: false,
          aiTestResult: null,
          onRefreshChromeAi: jest.fn(),
        },
        props
      )
    );
  } finally {
    if (previousReact === undefined) delete global.React;
    else global.React = previousReact;
  }
}

function findSaveButton(root) {
  return collectElements(root, []).find(
    (element) =>
      typeof element.props.onClick === 'function' &&
      JSON.stringify(element.props.children || '').includes('Salvar Configurações')
  );
}

describe('AiSettingsModal provider settings', () => {
  describe('normalizeProvider', () => {
    test('keeps a valid preference untouched', () => {
      expect(normalizeProvider('chrome')).toBe('chrome');
      expect(normalizeProvider('auto')).toBe('auto');
      expect(normalizeProvider('local')).toBe('local');
      expect(normalizeProvider('cloud')).toBe('cloud');
    });

    test('trims and lowercases the stored preference', () => {
      expect(normalizeProvider(' Chrome ')).toBe('chrome');
      expect(normalizeProvider('LOCAL')).toBe('local');
    });

    test('falls back to auto for unknown or empty values', () => {
      expect(normalizeProvider('banana')).toBe('auto');
      expect(normalizeProvider('')).toBe('auto');
      expect(normalizeProvider('   ')).toBe('auto');
      expect(normalizeProvider(null)).toBe('auto');
      expect(normalizeProvider(undefined)).toBe('auto');
      expect(normalizeProvider(42)).toBe('auto');
    });
  });

  describe('handleSaveSettings', () => {
    beforeEach(() => {
      localStorage.clear();
      window.ModalBase = function ModalBase() {
        return null;
      };
      try {
        delete window.__EduPlanAI__;
      } catch (err) {}
    });

    afterEach(() => {
      localStorage.clear();
      try {
        delete window.ModalBase;
      } catch (err) {}
      try {
        delete window.__EduPlanAI__;
      } catch (err) {}
    });

    test('persists an invalid provider as auto', () => {
      const setAiSettings = jest.fn();
      const root = renderModal({ aiSettings: { provider: 'banana' }, setAiSettings });
      const saveButton = findSaveButton(root);

      expect(saveButton).toBeDefined();
      saveButton.props.onClick();

      expect(setAiSettings).toHaveBeenCalledWith({ provider: 'auto' });
      expect(JSON.parse(localStorage.getItem('eduplan_ai_settings')).provider).toBe('auto');
    });

    test('persists a valid provider and keeps the other settings', () => {
      localStorage.setItem(
        'eduplan_ai_settings',
        JSON.stringify({ ollamaUrl: 'http://localhost:11434' })
      );
      const setAiSettings = jest.fn();
      const setIsAiSettingsModalOpen = jest.fn();
      const root = renderModal({
        aiSettings: { provider: 'chrome', ollamaModel: 'llama3.1' },
        setAiSettings,
        setIsAiSettingsModalOpen,
      });

      findSaveButton(root).props.onClick();

      expect(setAiSettings).toHaveBeenCalledWith({ provider: 'chrome', ollamaModel: 'llama3.1' });
      const stored = JSON.parse(localStorage.getItem('eduplan_ai_settings'));
      expect(stored.provider).toBe('chrome');
      expect(stored.ollamaModel).toBe('llama3.1');
      expect(stored.ollamaUrl).toBe('http://localhost:11434');
      expect(setIsAiSettingsModalOpen).toHaveBeenCalledWith(false);
    });

    test('sends the normalized value to the factory before persisting', () => {
      const factory = { setProviderPreference: jest.fn(() => 'local') };
      window.__EduPlanAI__ = { factory };
      const setAiSettings = jest.fn();
      const root = renderModal({ aiSettings: { provider: 'invalid' }, setAiSettings });

      findSaveButton(root).props.onClick();

      expect(factory.setProviderPreference).toHaveBeenCalledWith('auto');
      expect(setAiSettings).toHaveBeenCalledWith({ provider: 'local' });
      expect(JSON.parse(localStorage.getItem('eduplan_ai_settings')).provider).toBe('local');
    });

    test('closes the modal and notifies the user', () => {
      const setIsAiSettingsModalOpen = jest.fn();
      const showNotification = jest.fn();
      const onRefreshChromeAi = jest.fn();
      const root = renderModal({
        aiSettings: { provider: 'cloud' },
        setIsAiSettingsModalOpen,
        showNotification,
        onRefreshChromeAi,
      });

      findSaveButton(root).props.onClick();

      expect(setIsAiSettingsModalOpen).toHaveBeenCalledWith(false);
      expect(showNotification).toHaveBeenCalledWith('Configurações de IA salvas com sucesso!');
      expect(onRefreshChromeAi).toHaveBeenCalled();
      expect(JSON.parse(localStorage.getItem('eduplan_ai_settings')).provider).toBe('cloud');
    });
  });
});
