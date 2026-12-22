// ============================================================
// PlanField — rotulo + campo do ciclo de planejamento.
// Script classico: window.PlanField = function PlanField(...) {}
// Todo o visual vem de classes .plan-* em app/static/styles.css.
//
// Contrato (ver tests/plan-kit.test.jsx):
//   - `plan-field-input` so pode cair em um controle nativo
//     (input | textarea | select). Se o filho for um wrapper (<div>), ele e
//     renderizado como esta: aplicar a classe no wrapper ja criou caixa dupla,
//     botao sobre o rotulo seguinte e textarea invadindo o card de baixo no
//     Editor do Plano de Aula.
//   - `id` vai SO no controle, nunca no wrapper (senao o <label for> aponta
//     para a div e o campo deixa de ser focavel pelo rotulo).
//   - `action` e o slot de acao do campo (ex.: botao "Editar"), renderizado na
//     MESMA linha do rotulo — nunca sobreposto ao input.
// ============================================================
window.PlanField = function PlanField({
  label,
  hint = null,
  error = null,
  required = false,
  htmlFor = null,
  action = null,
  children,
}) {
  const TAGS_CONTROLE = ['input', 'textarea', 'select'];
  // So controles nativos recebem a classe. `typeof type === 'string'` nao basta:
  // <div>, <span> e <fieldset> tambem sao host elements e viravam caixa de input.
  const ehControleNativo =
    React.isValidElement(children) && TAGS_CONTROLE.indexOf(children.type) !== -1;

  // Um único ID estável para o controle: `htmlFor` tem precedência, depois o
  // `id` do próprio filho. Nunca é gerado no wrapper (quebraria o label for).
  const controlId =
    htmlFor != null
      ? htmlFor
      : ehControleNativo && children.props.id != null
        ? children.props.id
        : null;

  const classeControle = ehControleNativo
    ? ['plan-field-input', children.props.className].filter(Boolean).join(' ')
    : null;

  return (
    <div className="plan-field">
      {(label || action) && (
        <div className="plan-field__head">
          {label && (
            <label
              className="plan-field__label"
              htmlFor={controlId || undefined}
            >
              {String(label).toUpperCase()}
              {required && <span className="plan-field__required" aria-hidden="true"> *</span>}
            </label>
          )}
          {action && <div className="plan-field__action">{action}</div>}
        </div>
      )}
      <div className="plan-field__control">
        {ehControleNativo
          ? React.cloneElement(children, {
              className: classeControle,
              id: controlId || children.props.id,
              'aria-invalid': error ? true : undefined,
              'aria-required': required || undefined,
              required: required || undefined,
            })
          : children}
      </div>
      {hint && <p className="plan-field__hint">{hint}</p>}
      {error && <p className="plan-field__error" role="alert">{error}</p>}
    </div>
  );
};
