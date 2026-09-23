/* HardwareCheck.jsx — Componente que verifica se o dispositivo do usuário atende
   aos requisitos mínimos para rodar o Gemini Nano localmente.
   
   Requisitos (Chrome 138+ Prompt API):
   - 22 GB livres no volume do perfil Chrome
   - GPU: > 4 GB VRAM OU
   - CPU: 16 GB RAM + 4 núcleos ou mais
   
   O componente:
   1. Verifica storage disponível via navigator.storage.estimate()
   2. Tenta inferir GPU/CPU info (limitações do JS)
   3. Mostra aviso se incompatível, mas permite continuar usando Cloud AI
   4. Persiste a decisão no localStorage para não perguntar novamente
*/

import React, { useEffect, useState } from 'react';
import { AIProviderName } from '../../services/ai-provider.js';
import showNotification from '../utils/showNotification.js'; // Assuming this exists, or use global

const HardwareCheck = ({ onCheckComplete }) => {
  const [checked, setChecked] = useState(false);
  const [hardwareOk, setHardwareOk] = useState(null); // true, false, null = ainda checking
  const [showBanner, setShowBanner] = useState(false);
  const [deviceInfo, setDeviceInfo] = useState({
    storageGB: 0,
    ramGB: 0,
    cpuCores: 0,
    gpuVramGB: 0,
    model: navigator.platform || 'Desconhecido'
  });

  useEffect(() => {
    let isMounted = true;

    const checkHardware = async () => {
      try {
        // 1. Verificar armazenamento livre (Chrome estimate)
        const storageEstimate = await navigator.storage?.estimate?.();
        const storageGB = storageEstimate?.usage / (1024 * 1024 * 1024);
        const storageQuota = storageEstimate?.quota / (1024 * 1024 * 1024);
        const storageFree = storageQuota - storageEstimate?.usage / (1024 * 1024 * 1023);

        setDeviceInfo(prev => ({ ...prev, storageGB: Math.round(storageFree * 100) / 100 }));

        // 2. Verificar RAM e núcleos de CPU (navigator.deviceMemory e hardwareConcurrency)
        const ramGB = navigator.deviceMemory || 0;
        const cpuCores = navigator.hardwareConcurrency || 0;

        setDeviceInfo(prev => ({ ...prev, ramGB: Math.round(ramGB), cpuCores }));

        // 3. Inferir GPU (via WebGL renderer info - limitação: apenas string, não métricas precisas)
        let gpuVramGB = 0;
        try {
          const canvas = document.createElement('canvas');
          const webgl = canvas.getContext('webgl2') || canvas.getContext('webgl');
          if (webgl) {
            const debugInfo = webgl.getExtension('WEBGL_debug_renderer_info');
            if (debugInfo) {
              const renderer = webgl.getParameter(debugInfo.UNVIFp?.UNVIFp_DEBUG_RENDERER_STRING || webgl.getParameter(webgl.RENDERER));
              // Tentar extrair GB da string do renderer (heurística)
              const match = renderer?.match(/(\d+)\s*GB/i);
              if (match) gpuVramGB = parseInt(match[1]);
            }
          }
        } catch (e) {
          console.debug('Could not detect GPU via WebGL:', e);
        }
        setDeviceInfo(prev => ({ ...prev, gpuVramGB }));

        // 4. Lógica de compatibilidade do Gemini Nano
        // Requisitos: 22 GB livres OU (GPU > 4GB VRAM) OU (RAM > 16GB + cores >= 4)
        // Note: A regra real do Chrome pode variar; esta é uma heurística aproximada.
        const minStorageGB = 22;
        const minVramGB = 4;
        const minRamGB = 16;
        const minCores = 4;

        let hardwareOkValue = null; // null = ainda indeterminado, true = ok, false = incompatível

        // Se tem.storage livre suficiente
        if (storageFree >= minStorageGB * 1024 * 1024 * 1024) {
          hardwareOkValue = true;
        } else if (gpuVramGB >= minVramGB) {
          // Tem GPU sufficient
          hardwareOkValue = true;
        } else if (ramGB >= minRamGB && cpuCores >= minCores) {
          // RAM e cores suficientes
          hardwareOkValue = true;
        } else {
          hardwareOkValue = false;
        }

        if (isMounted) {
          setHardwareOk(hardwareOkValue);
          setChecked(true);
          setShowBanner(true);

          // Feedback ao usuário
          if (hardwareOkValue === true) {
            showNotification('Seu dispositivo atende aos requisitos para Gemini Nano local!');
          } else {
            const storageGB = Math.round(storageFree / (1024 * 1024 * 1023) * 100) / 100;
            const gpuInfo = gpuVramGB > 0 ? `GPU: ${gpuVramGB} GB VRAM` : 'GPU: informações não disponíveis';
            const ramInfo = `RAM: ${ramGB} GB`;
            const coresInfo = `Cores CPU: ${cpuCores}`;
            showNotification(
              `Seu dispositivo não atende aos requisitos mínimos para Gemini Nano.\n${storageGB} GB livres • ${gpuInfo} • ${ramInfo} • ${coresInfo}. IA será via cloud (servidor).`,
              'error'
            );
          }
        }
      } catch (err) {
        console.warn('Erro ao verificar hardware:', err);
        if (isMounted) {
          setHardwareOk(null); // erro na verificação
          setChecked(true);
          setShowBanner(true);
          showNotification('Não foi possível verificar hardware. Usando IA cloud por padrão.', 'warning');
        }
      }
    };

    checkHardware();

    return () => {
      isMounted = false;
    };
  }, [onCheckComplete]);

  useEffect(() => {
    // Se hardwareOk for true, podemos tentar inicializar o LocalAI imediatamente
    // Se false ou null, pular direto para CloudAI
    if (hardwareOk === true && !checked) {
      // Tentar inicializar o AIFactory com preferLocal
      // Isso já é feito no useEffect principal do app.jsx, mas aqui podemos dar um feedback
      setTimeout(() => {
        if (hardwareOk === true) {
          showNotification('Verificação concluída: dispositivo compatível para IA local.', 'success');
        }
      }, 500);
    }
  }, [hardwareOk, checked]);

  // Se já foi verificado anteriormente e o usuário já escolheu, não mostrar novamente
  useEffect(() => {
    const previouslyChecked = localStorage.getItem('eduplan_hardware_checked');
    if (previouslyChecked) {
      setChecked(true);
      const prev = JSON.parse(previouslyChecked);
      setHardwareOk(prev.hardwareOk);
      if (prev.hardwareOk === true) {
        setShowBanner(false); // Não mostrar banner novamente
      }
    }
  }, []);

  // Persistir resultado para não perguntar novamente
  useEffect(() => {
    if (checked && hardwareOk !== null) {
      localStorage.setItem(
        'eduplan_hardware_checked',
        JSON.stringify({ hardwareOk, checked: Date.now(), deviceInfo })
      );
    }
  }, [checked, hardwareOk]);

  // Toggle do banner
  const toggleBanner = () => setShowBanner(!showBanner);

  if (!showBanner && !checked) {
    // Primeiro render — iniciar verificação assíncrona
    // O useEffect acima já cuidou disso
  }

  if (!checked) {
    return null; // Aguardando verificação
  }

  if (!hardwareOk && !showBanner) {
    // Hardware incompatível, mas já marcou — mostrar aviso rápido
    return (
      <div className="fixed top-0 left-0 right-0 z-50 bg-slate-950/95 dark:bg-slate-900/95 p-6 md:p-8 max-w-2xl mx-auto">
        <div className="max-w-xl mx-auto">
          <div className="bg-rose-600/10 border border-rose-600/30 rounded-xl p-6">
            <div className="flex items-start gap-3">
              <div className="mt-1">
                <span className="material-symbols-outlined text-2xl text-rose-400">error</span>
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">Requisitos de Hardware</h3>
                <p className="text-slate-400 text-sm">
                  Seu dispositivo não atende aos requisitos mínimos para o Gemini Nano local.
                  A aplicação usará IA via cloud (servidor). Suas interações com IA continuarão funcionando.
                </p>
                <button
                  onClick={() => setShowBanner(true)}
                  className="mt-3 inline-block bg-primary hover:brightness-95 text-white font-medium py-2 rounded-full transition-colors text-sm"
                >
                  Entendido, usar Cloud AI
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return null; // Já tratado (banner ou OK)
};

export default HardwareCheck;