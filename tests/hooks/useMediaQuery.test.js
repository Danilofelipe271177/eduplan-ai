const React = require('react');
const { render, act } = require('@testing-library/react');

const { FilterProvider } = require('../../app/static/js/context/FilterContext.jsx');

global.matchMedia = jest.fn().mockImplementation(query => ({
  matches: false,
  media: query,
  onchange: null,
  addListener: jest.fn(),
  removeListener: jest.fn(),
  addEventListener: jest.fn(),
  removeEventListener: jest.fn(),
  dispatchEvent: jest.fn(),
}));

describe('useMediaQuery hook', () => {
  let matchMediaHandlers = {};

  beforeEach(() => {
    jest.clearAllMocks();
    matchMediaHandlers = {};

    global.matchMedia.mockImplementation(query => {
      const handler = {
        matches: false,
        media: query,
        addEventListener: jest.fn((event, fn) => {
          if (event === 'change') matchMediaHandlers[query] = fn;
        }),
        removeEventListener: jest.fn((event, fn) => {
          if (event === 'change' && matchMediaHandlers[query] === fn) {
            delete matchMediaHandlers[query];
          }
        }),
        dispatchEvent: jest.fn(),
      };
      return handler;
    });
  });

  const useMediaQuery = require('../../app/static/js/hooks/useMediaQuery.js').default;

  function TestComponent({ query, children }) {
    const matches = useMediaQuery(query);
    return React.createElement('div', { 'data-testid': 'result', 'data-query': query }, 
      children ? children(matches) : String(matches)
    );
  }

  test('returns false initially for non-matching query', () => {
    global.matchMedia.mockImplementation(query => ({
      matches: query === '(min-width: 1024px)',
      media: query,
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
    }));

    const { getByTestId } = render(
      React.createElement(FilterProvider, null,
        React.createElement(TestComponent, { query: '(max-width: 767px)' })
      )
    );

    expect(getByTestId('result').textContent).toBe('false');
  });

  test('returns true initially for matching query', () => {
    global.matchMedia.mockImplementation(query => ({
      matches: query === '(max-width: 767px)',
      media: query,
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
    }));

    const { getByTestId } = render(
      React.createElement(FilterProvider, null,
        React.createElement(TestComponent, { query: '(max-width: 767px)' })
      )
    );

    expect(getByTestId('result').textContent).toBe('true');
  });

  test('updates when media query changes', () => {
    let changeHandler;
    global.matchMedia.mockImplementation(query => ({
      matches: false,
      media: query,
      addEventListener: jest.fn((event, fn) => {
        if (event === 'change') changeHandler = fn;
      }),
      removeEventListener: jest.fn(),
      dispatchEvent: jest.fn(),
    }));

    const { getByTestId } = render(
      React.createElement(FilterProvider, null,
        React.createElement(TestComponent, { query: '(max-width: 767px)' })
      )
    );

    expect(getByTestId('result').textContent).toBe('false');

    act(() => {
      changeHandler({ matches: true });
    });

    expect(getByTestId('result').textContent).toBe('true');
  });

  test('handles multiple queries independently', () => {
    const handlers = {};
    global.matchMedia.mockImplementation(query => {
      let initialMatch = false;
      if (query === '(min-width: 768px) and (max-width: 1023px)') initialMatch = true;
      return {
        matches: initialMatch,
        media: query,
        addEventListener: jest.fn((event, fn) => {
          if (event === 'change') handlers[query] = fn;
        }),
        removeEventListener: jest.fn(),
        dispatchEvent: jest.fn(),
      };
    });

    function MultiQueryComponent() {
      const isMobile = useMediaQuery('(max-width: 767px)');
      const isTablet = useMediaQuery('(min-width: 768px) and (max-width: 1023px)');
      const isDesktop = useMediaQuery('(min-width: 1024px)');
      return React.createElement('div', null,
        React.createElement('span', { 'data-testid': 'mobile' }, String(isMobile)),
        React.createElement('span', { 'data-testid': 'tablet' }, String(isTablet)),
        React.createElement('span', { 'data-testid': 'desktop' }, String(isDesktop))
      );
    }

    const { getByTestId } = render(
      React.createElement(FilterProvider, null, React.createElement(MultiQueryComponent))
    );

    expect(getByTestId('mobile').textContent).toBe('false');
    expect(getByTestId('tablet').textContent).toBe('true');
    expect(getByTestId('desktop').textContent).toBe('false');
  });

  test('cleans up event listener on unmount', () => {
    const removeListener = jest.fn();
    global.matchMedia.mockImplementation(query => ({
      matches: false,
      media: query,
      addEventListener: jest.fn(),
      removeEventListener: removeListener,
      dispatchEvent: jest.fn(),
    }));

    function MountComponent() {
      const matches = useMediaQuery('(max-width: 767px)');
      return React.createElement('div', { 'data-testid': 'result' }, String(matches));
    }

    const { unmount } = render(
      React.createElement(FilterProvider, null, React.createElement(MountComponent))
    );

    unmount();

    expect(removeListener).toHaveBeenCalled();
  });

  test('returns false in SSR environment', () => {
    const originalWindow = global.window;
    global.window = undefined;

    try {
      jest.resetModules();
      const useMediaQuerySSR = require('../../app/static/js/hooks/useMediaQuery.js').default;
      
      function SSRComponent() {
        const matches = useMediaQuerySSR('(max-width: 767px)');
        return React.createElement('div', { 'data-testid': 'result' }, String(matches));
      }

      const { getByTestId } = render(React.createElement(SSRComponent));
      expect(getByTestId('result').textContent).toBe('false');
    } finally {
      global.window = originalWindow;
    }
  });
});