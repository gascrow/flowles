export type BpmnElementType =
  | 'startEvent'
  | 'userTask'
  | 'serviceTask'
  | 'exclusiveGateway'
  | 'endEvent';

export interface FormFieldDefinition {
  id: string;
  label: string;
  type: 'string' | 'number' | 'boolean' | 'date' | 'file';
  required: boolean;
  defaultValue?: string;
}

export interface ProcessElement {
  id: string;
  type: BpmnElementType;
  name: string;
  actor?: string;
  description?: string;
  formFields?: FormFieldDefinition[];
  slaDuration?: string;
}

export interface ProcessFlow {
  id: string;
  sourceRef: string;
  targetRef: string;
  condition?: string;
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
