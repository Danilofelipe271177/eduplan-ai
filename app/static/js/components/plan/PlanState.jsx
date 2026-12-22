// ============================================================
// PlanState — estado vazio / erro / carregando.
// Script clássico: window.PlanState = function PlanState(...) {}
// Todo o visual vem de classes .plan-* em app/static/styles.css.
// ============================================================
window.PlanState = function PlanState({
  kind = 'empty',
  title,
  message = null,
  icon = null,
  action = null,
}) {
  const isError = kind === 'error';
  const isLoading = kind === 'loading';
  const isEmpty = kind === 'empty';

  const className = `plan-state plan-state--${kind}`;
  const role = isError || isLoading ? 'status' : undefined;

  return (
    <div className={className} role={role}>
      {icon && (
        <span aria-hidden="true" className="app-icon" data-icon={icon} />
      )}
      {isLoading && <span className="plan-progress" aria-hidden="true" />}
      <h4 className="plan-state__title">{title}</h4>
      {message && <p className="plan-state__message">{message}</p>}
      {action && <div className="plan-state__action">{action}</div>}
    </div>
  );
};
