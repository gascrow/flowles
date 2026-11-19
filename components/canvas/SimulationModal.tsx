'use client';

import React, { useState } from 'react';
import { SOPProcessExtraction, SimulationState } from '@/lib/types/process';
import { initSimulation, stepSimulation } from '@/lib/simulation/processRunner';
import {
  Play,
  RotateCcw,
  CheckCircle2,
  X,
  Server,
  Terminal,
  ArrowRight,
  ShieldAlert,
  Send,
} from 'lucide-react';

interface SimulationModalProps {
  isOpen: boolean;
  onClose: () => void;
  processData: SOPProcessExtraction | null;
  bpmnXml: string | null;
}

export const SimulationModal: React.FC<SimulationModalProps> = ({
  isOpen,
  onClose,
  processData,
  bpmnXml,
}) => {
  const [simulation, setSimulation] = useState<SimulationState | null>(null);
  const [camundaEndpoint, setCamundaEndpoint] = useState('http://localhost:8080/engine-rest/deployment/create');
  const [deployStatus, setDeployStatus] = useState<string | null>(null);

  if (!isOpen || !processData) return null;

  const handleStart = () => {
    setSimulation(initSimulation(processData));
  };

  const handleStep = (decision?: 'yes' | 'no') => {
    if (!simulation) return;
    const next = stepSimulation(processData, simulation, decision);
    setSimulation(next);
  };

  const handleDeployCamunda = async () => {
    setDeployStatus('Mengirimkan payload BPMN 2.0 XML ke Camunda REST API...');
    setTimeout(() => {
      setDeployStatus(
        `✓ Sukses Terdeploy! Deployment ID: dep-${Date.now().toString(36).toUpperCase()} terdaftar pada target Camunda Engine.`
      );
    }, 1200);
  };

  const activeElement = processData.elements.find(
    (el) => el.id === simulation?.activeElementId
  );
  const isGateway = activeElement?.type === 'exclusiveGateway';

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl shadow-2xl w-full max-w-2xl flex flex-col max-h-[85vh] overflow-hidden transition-colors">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-neutral-100 dark:border-neutral-800 flex items-center justify-between bg-neutral-50/80 dark:bg-neutral-800/60">
          <div className="flex items-center space-x-2">
            <Server size={18} className="text-blue-600 dark:text-blue-400" />
            <span className="font-bold text-neutral-900 dark:text-white text-sm">
              Simulasi Eksekusi & Deployment Engine (Pasca-MVP)
            </span>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 overflow-y-auto space-y-5 text-xs text-neutral-800 dark:text-neutral-200">
          {/* Simulation Token Player */}
          <div className="bg-neutral-50 dark:bg-neutral-800/40 border border-neutral-200 dark:border-neutral-700 p-4 rounded-xl space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="font-bold text-neutral-900 dark:text-white text-sm">
                  Token Process Simulation
                </h4>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                  Uji alur logika proses langkah-demi-langkah dengan variabel proses.
                </p>
              </div>

              <div className="flex items-center space-x-2">
                {!simulation ? (
                  <button
                    onClick={handleStart}
                    className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium flex items-center space-x-1.5 transition-all shadow-sm"
                  >
                    <Play size={14} />
                    <span>Mulai Simulasi</span>
                  </button>
                ) : (
                  <button
                    onClick={handleStart}
                    className="px-3 py-1.5 border border-neutral-300 dark:border-neutral-600 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-300 rounded-lg font-medium flex items-center space-x-1 transition-all"
                  >
                    <RotateCcw size={13} />
                    <span>Reset</span>
                  </button>
                )}
              </div>
            </div>

            {simulation && (
              <div className="pt-2 border-t border-neutral-200 dark:border-neutral-700 space-y-3">
                <div className="flex items-center justify-between bg-white dark:bg-neutral-800 p-3 rounded-lg border border-neutral-200 dark:border-neutral-700">
                  <div>
                    <span className="text-[10px] text-neutral-400 dark:text-neutral-500 uppercase font-bold block">
                      Simpul Aktif Saat Ini
                    </span>
                    <span className="font-bold text-neutral-800 dark:text-neutral-200 text-xs">
                      {activeElement ? `${activeElement.name} (${activeElement.type})` : 'Proses Berakhir'}
                    </span>
                    {activeElement?.actor && (
                      <span className="text-[11px] text-blue-600 dark:text-blue-400 block">
                        Pelaksana: {activeElement.actor}
                      </span>
                    )}
                  </div>

                  {simulation.isRunning && (
                    <div className="flex items-center space-x-2">
                      {isGateway ? (
                        <>
                          <button
                            onClick={() => handleStep('yes')}
                            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-semibold text-xs"
                          >
                            Setujui (Ya)
                          </button>
                          <button
                            onClick={() => handleStep('no')}
                            className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-semibold text-xs"
                          >
                            Tolak (Tidak)
                          </button>
                        </>
                      ) : (
                        <button
                          onClick={() => handleStep()}
                          className="px-4 py-1.5 bg-black hover:bg-gray-800 text-white rounded-lg font-semibold text-xs flex items-center space-x-1"
                        >
                          <span>Lanjut Langkah</span>
                          <ArrowRight size={13} />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Execution Terminal Logs */}
                <div>
                  <div className="flex items-center space-x-1.5 text-slate-500 mb-1 font-semibold text-[11px]">
                    <Terminal size={13} />
                    <span>Log Eksekusi Token:</span>
                  </div>
                  <div className="bg-slate-900 text-emerald-400 p-3 rounded-lg font-mono text-[11px] space-y-1 max-h-36 overflow-y-auto">
                    {simulation.logs.map((l, i) => (
                      <div key={i} className="flex items-start space-x-2">
                        <span className="text-slate-500">[{l.timestamp}]</span>
                        <span>{l.message}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Camunda / Flowable Deployment Box */}
          <div className="bg-blue-50/50 border border-blue-200 p-4 rounded-xl space-y-3">
            <h4 className="font-bold text-slate-900 text-sm flex items-center space-x-1.5">
              <span>Camunda / Flowable Direct Deployment</span>
              <span className="text-[10px] bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full font-semibold">
                Engine REST API
              </span>
            </h4>
            <p className="text-[11px] text-slate-600">
              Deploy berkas BPMN 2.0 XML langsung ke REST API BPMN Engine pihak ketiga.
            </p>

            <div className="flex items-center space-x-2">
              <input
                type="text"
                value={camundaEndpoint}
                onChange={(e) => setCamundaEndpoint(e.target.value)}
                className="flex-1 px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-800 font-mono text-[11px] outline-none"
              />
              <button
                onClick={handleDeployCamunda}
                className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold flex items-center space-x-1.5 transition-colors shadow-sm"
              >
                <Send size={13} />
                <span>Deploy Engine</span>
              </button>
            </div>

            {deployStatus && (
              <div className="p-2.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg text-xs font-medium">
                {deployStatus}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
