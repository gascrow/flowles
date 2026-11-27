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
  /**
   * Traceability: the SOP sentence (verbatim quote) this element comes from. Empty when the element was
   * inferred because the SOP does not say it (such elements become clarification questions).
   */
  sourceText?: string;
}

/** A question the AI asks the process owner about something the SOP leaves open. */
export interface ClarificationQuestion {
  id: string;
  question: string;
  /** Element the question is about (often an assumed branch). */
  elementId?: string;
  /** Suggested answers the user can pick with one click. */
  options?: string[];
  /** Filled in once the user answered and the diagram was updated. */
  answer?: string;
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
  clarifications?: ClarificationQuestion[];
  /** Retrieval sources used to enrich this extraction (reference docs + Knowledge chunks). */
  sources?: Array<{ id: string; title: string; locator: string }>;
}

// Matching the screenshot: Document | Both | Canvas
export type ViewMode = 'document' | 'both' | 'canvas';

export interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
  processData?: SOPProcessExtraction;
  /** Element/flow counts of a result message restored from chat history (no full process data). */
  summary?: { elements: number; flows: number };
  /** An action the assistant proposes; it runs only when the user confirms it in the chat. */
  /**
   * An action the assistant proposes; it runs only when the user confirms it in the chat. A refine with
   * `sourceText` is already covered by the SOP (from the document panel): the SOP is not extended.
   */
  action?: { kind: 'generate'; sop: string } | { kind: 'refine'; instruction: string; sourceText?: string };
  actionState?: 'pending' | 'done' | 'dismissed';
  /** Files uploaded with this message (cards; the full text only lives in the current session). */
  attachments?: import('../chat/attachments').ChatAttachment[];
  /** Reference sections cited in this answer (checked against the sources given to the model). */
  sources?: Array<{ id: string; title: string; locator: string; excerpt: string }>;
  /** On user messages: the editor state just before this message, so the chat can be undone to here. */
  checkpoint?: { process: SOPProcessExtraction | null; sop: string; title: string };
  /** On result messages of an AI revision: what changed in the diagram. */
  diff?: import('../bpmn/diff').ProcessDiff;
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
