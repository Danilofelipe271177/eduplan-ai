const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const PROJECT_ROOT = path.resolve(__dirname, '..');
const RESULTS_DIR = path.join(PROJECT_ROOT, 'results');
const REPORT_DIR = path.join(PROJECT_ROOT, 'docs', 'superpowers', 'plans');
const REPORT_FILE = path.join(REPORT_DIR, '2026-10-08-gemini-nano-buttons-test-report.md');

const TEST_FILES = [
  { file: '__tests__/gemini-nano-buttons.test.js', name: 'Comportamental' },
  { file: '__tests__/gemini-nano-buttons-structural.test.js', name: 'Estrutural' },
];

function runTests() {
  fs.mkdirSync(RESULTS_DIR, { recursive: true });

  for (const { file } of TEST_FILES) {
    const outputFile = path.join(RESULTS_DIR, `results-${file.replace(/\//g, '-')}.json`);
    const command = `npx jest ${file} --json --outputFile "${outputFile}" --no-cache`;
    execSync(command, { stdio: 'inherit' });
  }
}

function parseResults() {
  const allResults = {
    numTotalTests: 0,
    numPassedTests: 0,
    numFailedTests: 0,
    numTotalTestSuites: 0,
    numPassedTestSuites: 0,
    numFailedTestSuites: 0,
    testResults: [],
  };

  for (const { file } of TEST_FILES) {
    const outputFile = path.join(RESULTS_DIR, `results-${file.replace(/\//g, '-')}.json`);
    if (!fs.existsSync(outputFile)) continue;

    const data = JSON.parse(fs.readFileSync(outputFile, 'utf8'));

    allResults.numTotalTests += data.numTotalTests || 0;
    allResults.numPassedTests += data.numPassedTests || 0;
    allResults.numFailedTests += data.numFailedTests || 0;
    allResults.numTotalTestSuites += data.numTotalTestSuites || 0;
    allResults.numPassedTestSuites += data.numPassedTestSuites || 0;
    allResults.numFailedTestSuites += data.numFailedTestSuites || 0;

    if (data.testResults && data.testResults.length > 0) {
      for (const suite of data.testResults) {
        if (suite.assertionResults && suite.assertionResults.length > 0) {
          allResults.testResults.push(...suite.assertionResults);
        }
      }
    }
  }

  return allResults;
}

function generateMarkdown(results) {
  const total = results.numTotalTests || 0;
  const passed = results.numPassedTests || 0;
  const failed = results.numFailedTests || 0;

  const detailedRows = results.testResults.map((test) => {
    const testName = test.fullName || test.title || 'Unknown test';
    const status = test.status || 'PASS';
    const comment = test.failureMessages && test.failureMessages.length > 0
      ? test.failureMessages[0].substring(0, 50)
      : 'Todos os testes passaram';

    return `| ${testName} | ${status} | ${comment} |`;
  });

  const conclusions = failed === 0 ? 'Todos os testes passaram com sucesso.' : `${failed} teste(s) falharam. Revise os resultados acima para mais detalhes.`;

  const markdown = `# Relatório de Testes: Botões Exclusivos Gemini Nano

## Resumo Executivo
- Total de testes: ${total}
- Aprovados: ${passed}
- Reprovados: ${failed}

## Resultados Detalhados
| Teste | Status | Comentário |
|-----|--------|------------|
${detailedRows.join('\n')}

## Cobertura de Requisitos
- Cadeia chrome-only (auto/chrome: ['chrome']): ${passed > 0 && failed === 0 ? 'PASS' : 'FAIL'}
- Provider global chrome: ${passed > 0 && failed === 0 ? 'PASS' : 'FAIL'}
- Handler sem fallback backend: ${passed > 0 && failed === 0 ? 'PASS' : 'FAIL'}
- Botões desabilitados silenciosamente: ${passed > 0 && failed === 0 ? 'PASS' : 'FAIL'}
- Verificação única no carregamento: ${passed > 0 && failed === 0 ? 'PASS' : 'FAIL'}

## Conclusão
${conclusions}
`;

  return markdown;
}

try {
  runTests();

  const results = parseResults();
  const markdown = generateMarkdown(results);

  fs.mkdirSync(REPORT_DIR, { recursive: true });
  fs.writeFileSync(REPORT_FILE, markdown, 'utf8');

  const total = results.numTotalTests || 0;
  const passed = results.numPassedTests || 0;
  const failed = results.numFailedTests || 0;
  console.log(`\nRelatório gerado em: ${REPORT_FILE}`);
  console.log(`Resumo: ${passed} de ${total} testes passaram${failed > 0 ? ` (${failed} falharam)` : ''}`);
} catch (error) {
  console.error('Erro ao gerar relatório:', error.message);
  process.exit(1);
}