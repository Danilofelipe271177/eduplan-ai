// debounce generico — app/static/js/utils/debounce.js
// leading/trailing/cancel/flush/pending, TypeError, delay invalido.
const debounce = require('../app/static/js/utils/debounce.js');

jest.useFakeTimers();

describe('debounce', () => {
  let fn;
  beforeEach(() => {
    fn = jest.fn(function () { return 'ret'; });
  });
  afterEach(() => {
    jest.clearAllTimers();
  });

  test('lanca TypeError se func nao e funcao', () => {
    expect(() => debounce(null, 100)).toThrow(TypeError);
    expect(() => debounce('x', 100)).toThrow(TypeError);
    expect(() => debounce(undefined, 100)).toThrow(TypeError);
  });

  test('trailing (padrao): multiplas chamadas resultam em 1 invoke com ultimos args', () => {
    const d = debounce(fn, 200);
    d(1); d(2); d(3);
    expect(fn).not.toHaveBeenCalled();
    expect(d.pending()).toBe(true);
    jest.advanceTimersByTime(200);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith(3);
    expect(d.pending()).toBe(false);
  });

  test('preserva contexto (this) da ultima chamada', () => {
    const ctx1 = { id: 1 };
    const ctx2 = { id: 2 };
    const seen = [];
    const d = debounce(function () { seen.push(this); }, 100);
    d.call(ctx1);
    d.call(ctx2);
    jest.advanceTimersByTime(100);
    expect(seen).toEqual([ctx2]);
  });

  test('leading:true invoca imediatamente na primeira chamada', () => {
    const d = debounce(fn, 200, { leading: true });
    d('a');
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith('a');
  });

  test('leading:true + trailing:false invoca so na borda inicial', () => {
    const d = debounce(fn, 200, { leading: true, trailing: false });
    d('a'); d('b'); d('c');
    expect(fn).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(500);
    expect(fn).toHaveBeenCalledTimes(1);
    // apos janela, nova chamada lidera de novo
    d('d');
    expect(fn).toHaveBeenCalledTimes(2);
  });

  test('cancel(): aborta invoke pendente e limpa pending', () => {
    const d = debounce(fn, 200);
    d('x');
    expect(d.pending()).toBe(true);
    d.cancel();
    expect(d.pending()).toBe(false);
    jest.advanceTimersByTime(500);
    expect(fn).not.toHaveBeenCalled();
  });

  test('flush(): executa imediatamente o pendente e retorna resultado', () => {
    const d = debounce(fn, 200);
    d('y');
    const out = d.flush();
    expect(out).toBe('ret');
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith('y');
    expect(d.pending()).toBe(false);
    jest.advanceTimersByTime(500);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  test('flush() sem pendente retorna undefined e nao invoca', () => {
    const d = debounce(fn, 200);
    expect(d.flush()).toBeUndefined();
    expect(fn).not.toHaveBeenCalled();
  });

  test('delay negativo/NaN/ausente cai no default 300ms (nao 0)', () => {
    const dNeg = debounce(fn, -50);
    dNeg();
    jest.advanceTimersByTime(0);
    expect(fn).not.toHaveBeenCalled();
    jest.advanceTimersByTime(300);
    expect(fn).toHaveBeenCalledTimes(1);

    fn.mockClear();
    const dNaN = debounce(fn, NaN);
    dNaN();
    jest.advanceTimersByTime(299);
    expect(fn).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    expect(fn).toHaveBeenCalledTimes(1);

    fn.mockClear();
    const dDef = debounce(fn);
    dDef();
    jest.advanceTimersByTime(299);
    expect(fn).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    expect(fn).toHaveBeenCalledTimes(1);
  });
});
