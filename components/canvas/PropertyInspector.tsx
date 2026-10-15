'use client';

import React, { useState, useEffect } from 'react';
import { ProcessElement, FormFieldDefinition } from '@/lib/types/process';
import { X, Sliders, Plus, Trash2, Check, Clock, User, FileText } from 'lucide-react';

interface PropertyInspectorProps {
  element: ProcessElement | null;
  onClose: () => void;
  onUpdateElement: (updated: ProcessElement) => void;
}

export const PropertyInspector: React.FC<PropertyInspectorProps> = ({
  element,
  onClose,
  onUpdateElement,
}) => {
  const [name, setName] = useState('');
  const [actor, setActor] = useState('');
  const [slaDuration, setSlaDuration] = useState('');
  const [description, setDescription] = useState('');
  const [formFields, setFormFields] = useState<FormFieldDefinition[]>([]);
  const [savedFeedback, setSavedFeedback] = useState(false);

  useEffect(() => {
    if (element) {
      setName(element.name || '');
      setActor(element.actor || '');
      setSlaDuration(element.slaDuration || '');
      setDescription(element.description || '');
      setFormFields(element.formFields || []);
    }
  }, [element]);

  if (!element) return null;

  const handleSave = () => {
    onUpdateElement({
      ...element,
      name,
      actor,
      slaDuration,
      description,
      formFields,
    });
    setSavedFeedback(true);
    setTimeout(() => setSavedFeedback(false), 1500);
  };

  const addFormField = () => {
    const newField: FormFieldDefinition = {
      id: `field_${Date.now()}`,
      label: 'Input Baru',
      type: 'string',
      required: false,
    };
    setFormFields([...formFields, newField]);
  };

  const removeFormField = (idx: number) => {
    setFormFields(formFields.filter((_, i) => i !== idx));
  };

  return (
    <div className="absolute right-6 top-14 z-[99999] w-84 bg-white border border-gray-200 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh] animate-in fade-in slide-in-from-right-4 duration-150">
      {/* Header */}
      <div className="p-3.5 border-b border-gray-100 flex items-center justify-between bg-gray-50/80">
        <div className="flex items-center space-x-2">
          <Sliders size={16} className="text-blue-600" />
          <span className="text-xs font-bold text-gray-800">Properti Elemen BPMN</span>
        </div>
        <button
          onClick={onClose}
          className="p-1 rounded-md text-gray-400 hover:text-gray-700 hover:bg-gray-200/60 transition-colors"
        >
          <X size={15} />
        </button>
      </div>

      {/* Body */}
      <div className="p-4 overflow-y-auto space-y-3.5 text-xs">
        <div>
          <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">
            Element ID & Type
          </label>
          <div className="flex items-center justify-between bg-gray-100 px-2.5 py-1.5 rounded-lg text-gray-700 font-mono text-[11px]">
            <span>{element.id}</span>
            <span className="bg-blue-100 text-blue-700 text-[9px] px-1.5 py-0.5 rounded font-semibold uppercase">
              {element.type}
            </span>
          </div>
        </div>

        <div>
          <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">
            Nama Simpul
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-2.5 py-1.5 border border-gray-200 rounded-lg text-gray-800 outline-none focus:border-blue-500 font-medium"
          />
        </div>

        <div>
          <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1 flex items-center space-x-1">
            <User size={12} />
            <span>Aktor / Pelaksana Tugas</span>
          </label>
          <input
            type="text"
            value={actor}
            onChange={(e) => setActor(e.target.value)}
            placeholder="Contoh: Manajer Departemen"
            className="w-full px-2.5 py-1.5 border border-gray-200 rounded-lg text-gray-800 outline-none focus:border-blue-500"
          />
        </div>

        <div>
          <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1 flex items-center space-x-1">
            <Clock size={12} />
            <span>Target Durasi / SLA</span>
          </label>
          <input
            type="text"
            value={slaDuration}
            onChange={(e) => setSlaDuration(e.target.value)}
            placeholder="Contoh: 1 Hari Kerja"
            className="w-full px-2.5 py-1.5 border border-gray-200 rounded-lg text-gray-800 outline-none focus:border-blue-500"
          />
        </div>

        {/* Form Fields Section (Pasca-MVP) */}
        <div className="pt-2 border-t border-gray-100">
          <div className="flex items-center justify-between mb-2">
            <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider flex items-center space-x-1">
              <FileText size={12} />
              <span>Form Fields (Camunda/User Form)</span>
            </label>
            <button
              onClick={addFormField}
              className="text-[10px] text-blue-600 font-semibold hover:underline flex items-center space-x-0.5"
            >
              <Plus size={12} />
              <span>Tambah</span>
            </button>
          </div>

          <div className="space-y-1.5">
            {formFields.length === 0 ? (
              <p className="text-[11px] text-gray-400 italic">Belum ada kolom form.</p>
            ) : (
              formFields.map((field, idx) => (
                <div
                  key={field.id}
                  className="p-2 bg-gray-50 border border-gray-200 rounded-lg space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <input
                      type="text"
                      value={field.label}
                      onChange={(e) => {
                        const updated = [...formFields];
                        updated[idx].label = e.target.value;
                        setFormFields(updated);
                      }}
                      className="text-xs font-medium text-gray-800 bg-transparent border-b border-gray-300 outline-none w-3/4 pb-0.5"
                    />
                    <button
                      onClick={() => removeFormField(idx)}
                      className="text-gray-400 hover:text-rose-600 p-0.5"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                  <div className="flex items-center space-x-2 text-[10px] text-gray-500">
                    <select
                      value={field.type}
                      onChange={(e) => {
                        const updated = [...formFields];
                        updated[idx].type = e.target.value as any;
                        setFormFields(updated);
                      }}
                      className="bg-white border border-gray-200 rounded px-1.5 py-0.5 outline-none"
                    >
                      <option value="string">Teks</option>
                      <option value="number">Angka / Nominal</option>
                      <option value="date">Tanggal</option>
                      <option value="file">Dokumen / Bukti</option>
                    </select>
                    <label className="flex items-center space-x-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={field.required}
                        onChange={(e) => {
                          const updated = [...formFields];
                          updated[idx].required = e.target.checked;
                          setFormFields(updated);
                        }}
                      />
                      <span>Wajib</span>
                    </label>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="p-3 border-t border-gray-100 bg-gray-50 flex items-center justify-end space-x-2">
        <button
          onClick={handleSave}
          className="px-3.5 py-1.5 bg-black hover:bg-gray-800 text-white rounded-lg text-xs font-semibold flex items-center space-x-1.5 transition-all shadow-sm"
        >
          {savedFeedback ? <Check size={14} className="text-emerald-400" /> : null}
          <span>{savedFeedback ? 'Tersimpan' : 'Terapkan Properti'}</span>
        </button>
      </div>
    </div>
  );
};
