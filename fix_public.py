import sys

content = open('public/static/js/components/RubricaView.jsx', 'r', encoding='utf-8').read()

target = """                          <div className="bg-white/60 dark:bg-slate-800/60 rounded-lg p-3 min-h-[90px] border border-slate-200/60 dark:border-slate-700/40">
                            <textarea
                              value={row[lvl.id] || ''}
                              onChange={(e) => handleUpdateDimensionField(row.id, lvl.id, e.target.value)}
                              rows="3"
                              className="w-full text-xs sm:text-sm text-slate-700 dark:text-slate-300 bg-transparent focus:outline-none resize-y leading-relaxed placeholder:text-slate-500 dark:placeholder:text-slate-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600 focus-visible:outline-offset-1 input-base"
                              placeholder="Descreva a evidência esperada para este nível..."
                            />
                          </div>"""

replacement = """                          <div className="bg-white/60 dark:bg-slate-800/60 rounded-lg p-3 border border-slate-200/60 dark:border-slate-700/40">
                            <textarea
                              value={row[lvl.id] || ''}
                              onChange={(e) => {
                                handleUpdateDimensionField(row.id, lvl.id, e.target.value);
                                e.target.style.height = 'auto';
                                e.target.style.height = e.target.scrollHeight + 'px';
                              }}
                              ref={(el) => {
                                if (el) {
                                  el.style.height = 'auto';
                                  el.style.height = el.scrollHeight + 'px';
                                }
                              }}
                              style={{ minHeight: '80px', overflow: 'hidden' }}
                              className="w-full text-xs sm:text-sm text-slate-700 dark:text-slate-300 bg-transparent focus:outline-none resize-none leading-relaxed placeholder:text-slate-500 dark:placeholder:text-slate-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600 focus-visible:outline-offset-1 input-base rubrica-textarea-auto"
                              placeholder="Descreva a evidência esperada para este nível..."
                            />
                          </div>"""

if target in content:
    content = content.replace(target, replacement)
    with open('public/static/js/components/RubricaView.jsx', 'w', encoding='utf-8') as f:
        f.write(content)
    print('Sucesso!')
else:
    print('Erro: target não encontrado')
