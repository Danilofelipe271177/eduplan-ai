"use strict";

// Toast Notification — pill flutuante estilo Twitter/X
window.Toast = function Toast({
  toastMessage
}) {
  if (!toastMessage) return null;
  return /*#__PURE__*/React.createElement("div", {
    role: "status",
    "aria-live": "polite",
    className: "print:hidden fixed bottom-24 md:bottom-6 right-4 md:right-6 z-50 bg-foreground text-background px-4 py-3 rounded-full shadow-card flex items-center space-x-2.5 animate-fade-in max-w-[90vw]"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "material-symbols-outlined text-[18px] text-primary"
  }, "check_circle"), /*#__PURE__*/React.createElement("span", {
    className: "text-sm font-medium truncate"
  }, toastMessage));
};
