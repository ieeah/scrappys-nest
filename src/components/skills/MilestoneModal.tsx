import React from 'react';
import { BottomSheet } from '@/components/BottomSheet';
import type { SkillNode } from '@/types';
import skillsData from '@/data/skills.json';
import { BRANCH_CONFIGS } from './types';
import { SLOT_DEFINITIONS } from './skillLayout';
import { canAllocatePoint, canDecrementPoint, calculateSkillBudget } from '@/lib/skillTree';
import { useAppStore } from '@/store';
import { Lock, Check, Trash2, Plus } from 'lucide-react';

const allNodes = skillsData as SkillNode[];
const nodeMap = new Map<string, SkillNode>(allNodes.map((n) => [n.id, n]));

type MilestoneModalProps = {
  slotId: string | null;
  onClose: () => void;
};

export const MilestoneModal: React.FC<MilestoneModalProps> = ({ slotId, onClose }) => {
  const skillAllocations = useAppStore((s) => s.skillAllocations);
  const extraSkillPoints = useAppStore((s) => s.extraSkillPoints);
  const sandboxMode = useAppStore((s) => s.sandboxMode);
  const allocateSkillPoint = useAppStore((s) => s.allocateSkillPoint);
  const decrementSkillPoint = useAppStore((s) => s.decrementSkillPoint);

  if (!slotId) return null;

  const slotDef = SLOT_DEFINITIONS[slotId];
  if (!slotDef || !slotDef.isMilestone) return null;

  const budget = calculateSkillBudget(
    extraSkillPoints,
    sandboxMode,
    skillAllocations
  );

  const branchCfg = BRANCH_CONFIGS[slotDef.category];
  const lang = 'it';

  const choiceNodes = (slotDef.choiceNodeIds || [])
    .map((id) => nodeMap.get(id))
    .filter((n): n is SkillNode => n !== undefined);

  if (choiceNodes.length === 0) return null;
  if (typeof document === 'undefined') return null;

  const title = slotDef.tier === 7 ? 'Scegli Abilità Apex' : 'Scegli Abilità Milestone';

  return (
    <BottomSheet
      title={title}
      onClose={onClose}
      panelClassName="max-w-4xl"
      titleSlot={
        <div className="flex items-center gap-3 min-w-0">
          <span
            className="w-3.5 h-3.5 rounded-full shadow-sm shrink-0"
            style={{ backgroundColor: branchCfg.color }}
          />
          <div className="min-w-0">
            <span className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              {branchCfg.nameIt} · MILESTONE {slotDef.minPointsSpent ? `${slotDef.minPointsSpent} SP` : ''}
            </span>
            <h2 className="text-lg md:text-2xl font-extrabold uppercase tracking-tight text-zinc-900 dark:text-white mt-0.5">
              {title}
            </h2>
          </div>
        </div>
      }
    >
        {/* Milestone Cards Grid (Matching Game Screenshot 2) */}
        <div
          className={`grid gap-3 pb-1 ${
            choiceNodes.length === 2
              ? 'grid-cols-1 md:grid-cols-2'
              : 'grid-cols-1 md:grid-cols-3'
          }`}
        >
          {choiceNodes.map((node) => {
            const currentPoints = skillAllocations[node.id] || 0;
            const isAllocated = currentPoints > 0;
            const canAlloc = canAllocatePoint(node.id, skillAllocations, budget, nodeMap);
            const canDec = canDecrementPoint(node.id, skillAllocations, nodeMap);

            // In-game style lock requirement messages
            let lockMsg: string | null = null;
            if (!canAlloc.allowed) {
              if (canAlloc.reason === 'gate_locked_10') {
                lockMsg = `Richiede 10 SP in ${branchCfg.nameIt}`;
              } else if (canAlloc.reason === 'gate_locked_30') {
                lockMsg = `Richiede 30 SP in ${branchCfg.nameIt}`;
              } else if (canAlloc.reason === 'gate_locked_40') {
                lockMsg = `Richiede 40 SP in ${branchCfg.nameIt}`;
              } else if (canAlloc.reason === 'insufficient_points') {
                lockMsg = 'Punti SP esauriti';
              } else if (canAlloc.reason === 'missing_prerequisite') {
                lockMsg = 'Requisiti mancanti';
              }
            }

            const handleUnlock = () => {
              allocateSkillPoint(node.id);
            };

            const handleRemove = () => {
              decrementSkillPoint(node.id);
            };

            return (
              <div
                key={node.id}
                className={`flex flex-col justify-between rounded-[24px] p-3 md:p-4 border transition-all ${
                  isAllocated
                    ? 'bg-emerald-50 dark:bg-zinc-900/90 border-emerald-500/60 shadow-lg shadow-emerald-950/10 dark:shadow-emerald-950/20'
                    : 'bg-zinc-50 dark:bg-zinc-900/50 border-zinc-200 dark:border-zinc-800/80 hover:border-zinc-300 dark:hover:border-zinc-700'
                }`}
              >
                {/* Card Top: Icon + Title in riga, Description */}
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    {/* Perk Icon */}
                    <div
                      className={`w-12 h-12 rounded-xl flex items-center justify-center border-2 overflow-hidden bg-white dark:bg-zinc-950 shadow-inner shrink-0 ${
                        isAllocated
                          ? 'border-emerald-500 dark:border-emerald-400'
                          : 'border-zinc-300 dark:border-zinc-700'
                      }`}
                    >
                      {node.icon ? (
                        <img
                          src={`${import.meta.env.BASE_URL}${node.icon.replace(/^\//, '')}`}
                          alt=""
                          className="w-8 h-8 object-contain drop-shadow"
                        />
                      ) : (
                        <span className="text-lg font-bold font-mono">?</span>
                      )}
                    </div>

                    <h3 className="min-w-0 flex-1 font-extrabold text-base uppercase tracking-tight text-zinc-900 dark:text-white leading-tight line-clamp-2 break-words">
                      {node.name[lang]}
                    </h3>
                  </div>

                  {/* Description */}
                  <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
                    {node.description[lang]}
                  </p>
                </div>

                {/* Card Bottom: Divider & Action Button */}
                <div className="mt-3 pt-3 border-t border-zinc-200 dark:border-zinc-800/80 flex flex-col gap-2">
                  {isAllocated ? (
                    <div className="flex items-center gap-2">
                      <div className="flex-1 min-h-11 px-3 rounded-xl bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border border-emerald-500/40 text-xs font-bold flex items-center justify-center gap-1.5 uppercase tracking-wider">
                        <Check size={16} />
                        <span>Abilità Applicata</span>
                      </div>
                      <button
                        type="button"
                        onClick={handleRemove}
                        disabled={!canDec.allowed}
                        className="min-h-11 min-w-11 flex items-center justify-center rounded-xl bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/50 border border-red-200 dark:border-red-800/40 text-xs font-bold transition-colors disabled:opacity-30 disabled:pointer-events-none"
                        title="Rimuovi punto perk"
                        aria-label="Rimuovi punto perk"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={handleUnlock}
                      disabled={!canAlloc.allowed}
                      className="w-full min-h-11 px-4 rounded-xl font-bold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 shadow-sm text-white bg-zinc-900 hover:bg-zinc-700 dark:text-zinc-950 dark:bg-white dark:hover:bg-zinc-200 disabled:bg-zinc-100 disabled:text-zinc-500 dark:disabled:bg-zinc-900 dark:disabled:text-zinc-600 disabled:border disabled:border-zinc-200 dark:disabled:border-zinc-800 disabled:pointer-events-none"
                    >
                      {lockMsg ? (
                        <>
                          <Lock size={14} />
                          <span>{lockMsg}</span>
                        </>
                      ) : (
                        <>
                          <Plus size={15} />
                          <span>Sblocca Perk</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
    </BottomSheet>
  );
};
