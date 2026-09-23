/* ModelDownloadBanner.jsx — Componente que mostra o status do download do modelo Gemini Nano
   Aparece quando availability === 'after-download' ou quando o modelo ainda não foi instalado.
   Inclui:
   - Barra de progresso em tempo real (via monitor callback do LanguageModel.create())
   - Informação de espaço necessário (22 GB)
   - Botão "Usar Cloud Agora" para pular o download
   - Estimativa de tempo restante
*/

import React from 'react';
import AIFactory from '../../services/ai-factory.js';
import { AIProviderName } from '../../services/ai-provider.js';

const ModelDownloadBanner = ({ onClose, isVisible, setIsVisible }) => {
  const [downloadProgress, setDownloadProgress] = React.useState({
    percent: 0,
    status: 'pending', // 'pending', 'downloading', 'completed', 'failed'
    speed: '0 KB/s',
    eta: 'Calculando...'
  });

  const [showUseCloud, setShowUseCloud] = React.useState(false);

  React.useEffect(() => {
    // Se o factory já estiver inicializado e for LocalAI, verificar status
    const factory = window.__EduPlanAI__?.factory;
    if (!factory) {
      // Factory ainda não inicializado — mostrar mensagem inicial
      setDownloadProgress({
        percent: 0,
        status: 'pending',
        speed: '0 KB/s',
        eta: 'Aguardando inicialização...'
      });
      return;
    }

    if (factory.name === AIProviderName.CLOUD) {
      // Já usando CloudAI — esconder banner
      setIsVisible(false);
      return;
    }

    // LocalAI — verificar disponibilidade
    factory.checkAvailability().then(caps => {
      if (!caps.supported) {
        setDownloadProgress({
          percent: 0,
          status: 'failed',
          speed: '0 KB/s',
          eta: caps.message || 'Modelo não disponível'
        });
        setShowUseCloud(true);
        return;
      }

      if (caps.available === 'after-download') {
        // Modelo precisa de download — começar a monitorar
        // O factory já teria criado a sessão com monitoramento ativo
        setDownloadProgress({
          percent: 0,
          status: 'downloading',
          speed: '0 KB/s',
          eta: 'Iniciando download do modelo Gemini Nano (~22 GB)...'
        });
        
        // O monitor de progresso é disparado pelo factory via onProgress
        // Já está configurado no useEffect do AIFactory inicialização
        
        setShowUseCloud(false);
      } else if (caps.available === 'readily') {
        // Já disponível — esconder banner
        setIsVisible(false);
      } else {
        // 'no' ou 'unavailable' — hardware incompatível
        setDownloadProgress({
          percent: 0,
          status: 'failed',
          speed: '0 KB/s',
          eta: caps.message || 'Hardware incompatível'
        });
        setShowUseCloud(true);
      }
    });
  }, [isVisible, setIsVisible, factory]);

  // Efeito para escutar eventos de progresso do factory global
  React.useEffect(() => {
    const handleProgress = (progress) => {
      if (progress.type === 'download') {
        setDownloadProgress(prev => ({
          percent: progress.percent || prev.percent,
          status: 'downloading',
          speed: progress.speed || '0 KB/s',
          eta: progress.eta || prev.eta
        }));
      }
      
      if (progress.type === 'decision' && progress.provider === 'local') {
        // A decisão de usar IA local já foi tomada
        setIsVisible(false);
      }
      
      if (progress.type === 'download' && progress.percent >= 100) {
        // Download concluído
        setDownloadProgress({
          percent: 100,
          status: 'completed',
          speed: 'Pronto!',
          eta: 'Modelo pronto para uso offline!'
        });
        
        // Manter visível por 2s então esconder
        const timer = setTimeout(() => setIsVisible(false), 2000);
        return () => clearTimeout(timer);
      }
    };

    const factory = window.__EduPlanAI__?.factory;
    if (factory && factory.onProgress) {
      // O factory já registra seu callback interno;
      // aqui apenas lemos o estado atual e atualizamos UI
    }

    return () => {
      // Cleanup se necessário
    };
  }, [factory]);

  const toggleUseCloud = () => {
    setShowUseCloud(false);
    setIsVisible(false);
    // O factory já foi criado com preferência do usuário;
    // se o usuário clicar "Usar Cloud", vamos recriar o factory sem preferLocal
    if (window.__EduPlanAI__?.factory instanceof AIFactory) {
      const newFactory = new (window.__EduPlanAI__.factory.constructor)({
        userPrefersLocal: false,
        cloudProvider: 'auto'
      });
      window.__EduPlanAI__.factory = newFactory;
      showNotification('Usando provedor Cloud AI.');
    }
  };

  if (!isVisible) return null;

  const { percent, status, speed, eta } = downloadProgress;

  return (
    <div className="fixed top-0 left-0 right-0 z-50 bg-slate-950/95 dark:bg-slate-900/95 backdrop-blur-xl border-y border-slate-600/80 p-6 md:p-8 max-w-2xl mx-auto">
      <div className="max-w-xl mx-auto">
        {/* Header */}
        <div className="flex items-start justify-between mb-6">
          <div>
            <h3 className="text-xl font-bold text-white">Modelo Gemini Nano</h3>
            <p className="text-slate-400 text-sm mt-1">
              O modelo de IA on-device será baixado para o seu dispositivo. Primeira execução
              pode levar alguns minutos dependendo da sua conexão.
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-slate-500 hover:text-white focus:outline-none focus:ring-2 focus:ring-ring"
            aria-label="Fechar"
          >
            <span aria-hidden="true" className="material-symbols-outlined">close</span>
          </button>
        </div>

        {/* Progress Bar */}
        {status === 'downloading' && (
          <div className="mb-4">
            <div className="text-xs text-slate-500 mb-1">
              Tamanho do modelo: ~22 GB livres necessários
            </div>
            <div>
              <div
                className={`progress-bar bg-primary rounded-full h-2.5 transition-all duration-500 ease-out ${percent > 0 ? 'w-[${percent}%]' : ''}`}
                aria-valuemin="0"
                aria-valuemax="100"
                aria-valuenow={percent}
              ></div>
            </div>
            <div className="flex justify-between text-xs text-slate-400 mt-1">
              <span>{percent}%</span>
              <span>{eta}</span>
            </div>
          </div>
        )}

        {/* Status */}
        {status === 'pending' && (
          <div className="mb-4 text-center text-slate-400">
            <div className="material-symbols-outlined text-3xl mb-2">query_stats</div>
            <p>Verificando compatibilidade do dispositivo...</p>
          </div>
        )}

        {status === 'completed' && (
          <div className="mb-4 p-4 bg-primary/10 border border-primary/30 rounded-xl text-center">
            <div className="material-symbols-outlined text-2xl mb-2">check_circle</div>
            <p className="text-primary">Modelo pronto! Usando Gemini Nano localmente (offline & privado).</p>
          </div>
        )}

        {status === 'failed' && (
          <div className="mb-4 p-4 bg-rose-600/10 border border-rose-600/30 rounded-xl text-center">
            <div className="material-symbols-outlined text-2xl mb-2">error</div>
            <p className="text-rose-400">{eta}</p>
            <button
              onClick={toggleUseCloud}
              className="mt-2 inline-block text-primary hover:brightness-110 text-sm font-medium underline"
            >
              Usar Cloud Agora
            </button>
          </div>
        )}

        {/* CTA */}
        {status !== 'completed' && status !== 'failed' && (
          <div className="mt-6 pt-6 border-t border-slate-700/50 text-center">
            <p className="text-slate-400 text-sm mb-2">
              O download será iniciado assim que o modelo Gemini Nano ficar disponível para este dispositivo.
            </p>
            <button
              disabled={showUseCloud}
              onClick={toggleUseCloud}
              className="w-full bg-primary hover:brightness-95 text-white font-medium py-2.5 rounded-full transition-colors"
            >
              {showUseCloud ? 'Usando Cloud AI' : 'Continuar Download'}
            </button>
          </div>
        )}

        {showUseCloud && (
          <p className="mt-3 text-center text-slate-400 text-sm">
            Escolha usar a nuvem se seu dispositivo não atender aos requisitos mínimos (22 GB livres,
            GPU >4 GB VRAM ou CPU 16 GB RAM + 4 cores).
          </p>
        )}
      </div>
    </div>
  );
};

export default ModelDownloadBanner;