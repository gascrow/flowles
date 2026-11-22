export type BpmnElementType =
  | 'startEvent'
  | 'userTask'
  | 'serviceTask'
  | 'manualTask'
  | 'exclusiveGateway'
  | 'parallelGateway'
  | 'intermediateTimerEvent'
  | 'boundaryTimerEvent'
  | 'endEvent';

export const GATEWAY_TYPES: readonly BpmnElementType[] = ['exclusiveGateway', 'parallelGateway'];
export const TASK_TYPES: readonly BpmnElementType[] = ['userTask', 'serviceTask', 'manualTask'];

export interface FormFieldDefinition {
  id: string;
  label: string;
  type: 'string' | 'number' | 'boolean' | 'date' | 'file' | 'enum';
  required: boolean;
  defaultValue?: string;
  /** Choices for an `enum` field, e.g. the answers to the next gateway's question. */
  options?: Array<{ id: string; label: string }>;
}

export interface ProcessElement {
  id: string;
  type: BpmnElementType;
  name: string;
  actor?: string;
  description?: string;
  formFields?: FormFieldDefinition[];
  slaDuration?: string;
  /** Timer events: wait time or deadline, either ISO 8601 (`P2D`) or Indonesian text (`2 hari`). */
  timerDuration?: string;
  /** boundaryTimerEvent: id of the task the timer is attached to. */
  attachedToRef?: string;
  /** boundaryTimerEvent: true cancels the task when the timer fires (default false: escalation only). */
  interrupting?: boolean;
}

export interface ProcessFlow {
  id: string;
  sourceRef: string;
  targetRef: string;
  /** Human label of the branch, i.e. the answer to the gateway question ("Lengkap", "Ditolak"). */
  condition?: string;
  /** Engine expression evaluated by the BPMS, e.g. `${berkasLengkap == 'lengkap'}`. */
  expression?: string;
  /** The gateway's default flow: taken when no other condition is true. Has no expression. */
  isDefault?: boolean;
}

export interface ProcessLane {
  id: string;
  name: string;
  actor: string;
  elementIds: string[];
}

export interface SOPProcessExtraction {
  processName: string;
  elements: ProcessElement[];
  flows: ProcessFlow[];
  lanes?: ProcessLane[];
  sopNarrative?: string;
}

// Matching the screenshot: Document | Both | Canvas
export type ViewMode = 'document' | 'both' | 'canvas';

export interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
  processData?: SOPProcessExtraction;
  status?: 'idle' | 'extracting' | 'converting' | 'success' | 'error';
}

export interface ValidationIssue {
  id: string;
  severity: 'error' | 'warning' | 'info';
  message: string;
  elementId?: string;
  autoFixable: boolean;
}

export interface SimulationState {
  isRunning: boolean;
  activeElementId: string | null;
  history: string[];
  variables: Record<string, any>;
  logs: Array<{ timestamp: string; message: string; type: 'info' | 'success' | 'warning' }>;
}
