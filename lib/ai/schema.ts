/**
 * JSON Schema of the process the LLM must return. Sent as `response_format: json_schema`, which the
 * backend forwards to Ollama as `format`, so small local models are constrained to valid JSON of this
 * shape. Optional fields stay optional; semantic rules are enforced by the parser and quality check.
 */
export const PROCESS_JSON_SCHEMA = {
  type: 'object',
  properties: {
    processName: { type: 'string' },
    elements: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          type: {
            type: 'string',
            enum: [
              'startEvent',
              'userTask',
              'serviceTask',
              'manualTask',
              'exclusiveGateway',
              'parallelGateway',
              'intermediateTimerEvent',
              'boundaryTimerEvent',
              'endEvent',
            ],
          },
          name: { type: 'string' },
          actor: { type: 'string' },
          description: { type: 'string' },
          slaDuration: { type: 'string' },
          timerDuration: { type: 'string' },
          attachedToRef: { type: 'string' },
          interrupting: { type: 'boolean' },
          sourceText: { type: 'string' },
        },
        required: ['id', 'type', 'name', 'actor'],
      },
    },
    flows: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          sourceRef: { type: 'string' },
          targetRef: { type: 'string' },
          condition: { type: 'string' },
          isDefault: { type: 'boolean' },
        },
        required: ['id', 'sourceRef', 'targetRef'],
      },
    },
    questions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          question: { type: 'string' },
          elementId: { type: 'string' },
          options: { type: 'array', items: { type: 'string' } },
        },
        required: ['question'],
      },
    },
  },
  required: ['processName', 'elements', 'flows'],
} as const;
