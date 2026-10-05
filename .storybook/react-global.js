// .storybook/react-global.js — os módulos de app/static/js (componentes,
// context, hooks) consomem o React GLOBAL (design UMD/IIFE do bundle de
// filtros): `const { useState } = React;` no topo dos módulos.
// Este módulo roda ANTES de qualquer import de componente (a ordem de
// imports dentro de um módulo ESM é garantida), então window.React existe
// na avaliação de cada componente.
import * as React from 'react';

window.React = React;

export default React;
