// ============================================================
// PlanActions — barra de ações do ciclo de planejamento.
// Script clássico: window.PlanActions = function PlanActions(...) {}
// Todo o visual vem de classes .plan-* em app/static/styles.css.
// ============================================================
window.PlanActions = function PlanActions({
  children,
  align = 'end',
  sticky = false,
  className: extraClassName = '',
}) {
  const className = `plan-actions plan-actions--${align}${sticky ? ' plan-actions--sticky' : ''}${extraClassName ? ` ${extraClassName}` : ''}`;

  return (
    <div className={className}>
      {children}
    </div>
  );
};
