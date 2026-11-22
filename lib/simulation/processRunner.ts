import { SOPProcessExtraction, ProcessElement, SimulationState } from '../types/process';

export interface ExecutionLog {
  timestamp: string;
  message: string;
  type: 'info' | 'success' | 'warning';
}

export function initSimulation(processData: SOPProcessExtraction): SimulationState {
  const startEl = processData.elements.find((el) => el.type === 'startEvent') || processData.elements[0];
  const now = new Date().toLocaleTimeString();

  return {
    isRunning: true,
    activeElementId: startEl ? startEl.id : null,
    history: startEl ? [startEl.id] : [],
    variables: {
      initiator: 'Karyawan',
      status: 'In Progress',
      approvalDecision: 'Approved',
      submittedAt: now,
    },
    logs: [
      {
        timestamp: now,
        message: `Instansi proses "${processData.processName}" dimulai pada simpul: ${startEl?.name || 'Start'}`,
        type: 'info',
      },
    ],
  };
}

export function stepSimulation(
  processData: SOPProcessExtraction,
  currentState: SimulationState,
  decision?: 'yes' | 'no'
): SimulationState {
  if (!currentState.activeElementId) return currentState;

  const currentElement = processData.elements.find((el) => el.id === currentState.activeElementId);
  const outgoingFlows = processData.flows.filter((f) => f.sourceRef === currentState.activeElementId);
  const now = new Date().toLocaleTimeString();

  if (outgoingFlows.length === 0) {
    return {
      ...currentState,
      isRunning: false,
      logs: [
        ...currentState.logs,
        {
          timestamp: now,
          message: `Proses selesai mencapai titik akhir: ${currentElement?.name || 'End'}`,
          type: 'success',
        },
      ],
    };
  }

  // Choose next flow
  // 'yes' takes the first non-default branch, 'no' the default (else) branch.
  let chosenFlow = outgoingFlows[0];
  if (currentElement?.type === 'exclusiveGateway' && outgoingFlows.length > 1) {
    const defaultFlow = outgoingFlows.find((f) => f.isDefault);
    const firstOther = outgoingFlows.find((f) => !f.isDefault) || outgoingFlows[0];
    if (decision === 'no') {
      chosenFlow = defaultFlow || outgoingFlows[1];
    } else {
      chosenFlow = firstOther;
    }
  }

  const nextElement = processData.elements.find((el) => el.id === chosenFlow.targetRef);
  const isFinished = nextElement?.type === 'endEvent';

  return {
    ...currentState,
    activeElementId: nextElement ? nextElement.id : null,
    isRunning: !isFinished,
    history: [...currentState.history, nextElement?.id || ''],
    logs: [
      ...currentState.logs,
      {
        timestamp: now,
        message: `Token berpindah melintasi "${chosenFlow.condition || 'Alur'}" ke: ${nextElement?.name} (${nextElement?.actor || 'Sistem'})`,
        type: isFinished ? 'success' : 'info',
      },
    ],
  };
}
