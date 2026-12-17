import React, { useState, useMemo } from "react";
import {
  Layers,
  Plus,
  Trash2,
  Copy,
  RotateCcw,
  Check,
  Package,
  CheckSquare,
  Gift,
  Pencil,
  FileJson,
  Compass,
  Wrench,
  FolderKanban,
  Scroll,
  Languages,
  X,
  Milestone,
  AlertCircle,
  ChevronDown,
  MapPin,
  Ticket,
} from "lucide-react";
import type {
  List,
  CheckboxAction,
  ActionTranslation,
  Reward,
  ListType,
  ItemInfo,
  TieredAction,
  ActionStep,
  ActionContext,
} from "@/types";
import { DevStudioLayout } from "@/components/DevStudioLayout";
import { ItemCardFrameV2 } from "@/components/ItemCardFrameV2";
import { ItemPicker } from "@/components/ItemPicker";
import { ItemQuantityModal } from "@/components/ItemQuantityModal";
import { ConfirmDeleteItemModal } from "@/components/ConfirmDeleteItemModal";
import { ConfirmActionModal } from "@/components/ConfirmActionModal";
import { IsoDateTimeField } from "@/components/IsoDateTimeField";
import { TieredActionTimeline } from "@/components/TieredActionTimeline";
import { useTranslation, getItemName, getListName, getListSearchFields, KNOWN_LANGUAGES, getActionLabel } from "@/i18n";
import { fuzzyMatch } from "@/lib/fuzzy";
import { validateExpeditionIndex } from "@/lib/validate";
import { isExpedition, isPass, isProject, withListType } from "@/lib/lists";
import { buildListsFileContent } from "@/lib/devArtifacts";
import { listFilesToApply } from "@/lib/devListFiles";
import { DevStickyActionBar, DevSearchFilterBar } from "@/components/dev";
import itemsDatabase from "@/data/items.json";
import { generateUUID } from "@/lib/uuid";
import { cn } from "@/lib/cn";
import { useDevListDrafts } from "@/hooks/dev/useDevListDrafts";
import { useDevListEditor } from "@/hooks/dev/useDevListEditor";
import { DevListCard } from "@/components/dev/DevListCard";
import { DevDamageChallengeSection } from "@/components/dev/DevDamageChallengeSection";
import { RewardBadge } from "@/components/RewardBadge";
import { DevRewardEditorModal } from "@/components/dev/DevRewardEditorModal";
import { DevListsTrash } from "@/components/dev/DevListsTrash";
import { DevListIssues } from "@/components/dev/DevListIssues";
import { DevLevelRequirements } from "@/components/dev/DevLevelRequirements";
import { DevPassPreview } from "@/components/dev/DevPassPreview";
import { DevPassSection } from "@/components/dev/DevPassSection";
import { DevActionContextModal } from "@/components/dev/DevActionContextModal";
import { ActionContextChips } from "@/components/ActionContextChips";

const LIST_TRANSLATION_LANGUAGES = KNOWN_LANGUAGES.filter((l) => l.code !== 'en');

/** Step in modifica: etichette separate per lingua, più ricompense e vincoli di contesto. */
type DevStepDraft = { id: string; labelEn: string; labelIt: string; rewards?: Reward[] } & ActionContext;

type GranularTargetType = "level" | "requirement" | "action" | "tieredStep" | "newTieredStep" | "editingTieredStep";

type GranularTarget = {
  type: GranularTargetType;
  title: string;
  subtitle?: string;
  itemId?: string;
  actionId?: string;
  tieredId?: string;
  stepId?: string;
  stepIndex?: number;
};

type DevListsPageProps = {
  onBack: () => void;
};

type FilterType = "all" | ListType;

const LIST_TYPES_ORDER: ListType[] = [
  "workbench",
  "expedition",
  "project",
  "quest",
  "pass",
  "custom",
];

const LIST_TYPE_CONFIG: Record<
  ListType,
  { label: string; icon: React.ReactNode; color: string; filename: string }
> = {
  workbench: {
    label: "Banchi da Lavoro",
    icon: <Wrench size={14} className="text-amber-500" />,
    color: "amber",
    filename: "workbenches.json",
  },
  expedition: {
    label: "Spedizioni",
    icon: <Compass size={14} className="text-blue-500" />,
    color: "blue",
    filename: "expeditions.json",
  },
  project: {
    label: "Progetti",
    icon: <FolderKanban size={14} className="text-purple-500" />,
    color: "purple",
    filename: "projects.json",
  },
  pass: {
    label: "Reward Pass",
    icon: <Ticket size={14} className="text-rose-500" />,
    color: "rose",
    filename: "passes.json",
  },
  quest: {
    label: "Quest",
    icon: <Scroll size={14} className="text-emerald-500" />,
    color: "emerald",
    filename: "quests.json",
  },
  custom: {
    label: "Personalizzate",
    icon: <Layers size={14} className="text-gray-500" />,
    color: "gray",
    filename: "custom-lists.json",
  },
};



export function DevListsPage({ onBack }: DevListsPageProps) {
  const { language } = useTranslation();
  const itemsMap = useMemo(() => itemsDatabase as Record<string, ItemInfo>, []);

  const { listsData, setListsData, initialData, resetAllDrafts } = useDevListDrafts();



  // Selected State
  const [activeFilter, setActiveFilter] = useState<FilterType>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedListId, setSelectedListId] = useState<string | null>(() => {
    return listsData.workbench[0]?.id || listsData.expedition[0]?.id || null;
  });
  const [activeLevelNumber, setActiveLevelNumber] = useState<number>(1);
  const [copied, setCopied] = useState(false);
  const [previewTab, setPreviewTab] = useState<"single" | "file" | "pass">("file");

  // Item Picker & Modal States (Reusing Custom List Modals)
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [itemToConfigure, setItemToConfigure] = useState<{
    item: ItemInfo;
    initialQty: number;
    editIndex?: number;
  } | null>(null);
  const [pendingPickerConfig, setPendingPickerConfig] = useState<{
    initialQty: number;
    editIndex?: number;
  } | null>(null);
  const [itemToDelete, setItemToDelete] = useState<{
    index: number;
    itemId: string;
    name: string;
    info?: ItemInfo;
  } | null>(null);
  const [selectedListTransLang, setSelectedListTransLang] = useState<string>("it");
  const [actionTransLang, setActionTransLang] = useState<string>("it");
  const [editingAction, setEditingAction] = useState<{
    id: string;
    labelEn: string;
    translations: Record<string, string>;
  } | null>(null);
  const [isAddingAction, setIsAddingAction] = useState(false);
  const [newActionEn, setNewActionEn] = useState("");
  const [newActionTranslations, setNewActionTranslations] = useState<Record<string, string>>({});

  // Tiered Actions state
  const [tieredActionTransLang, setTieredActionTransLang] = useState<string>("it");
  const [editingTieredAction, setEditingTieredAction] = useState<{
    id: string;
    labelEn: string;
    translations: Record<string, string>;
    labelIt: string;
    steps: Array<DevStepDraft>;
  } | null>(null);
  const [isAddingTieredAction, setIsAddingTieredAction] = useState(false);
  const [newTieredEn, setNewTieredEn] = useState("");
  const [newTieredTranslations, setNewTieredTranslations] = useState<Record<string, string>>({});
  const [newTieredIt, setNewTieredIt] = useState("");
  const [newTieredSteps, setNewTieredSteps] = useState<
    Array<DevStepDraft>
  >([]);

  // Granular Reward Editor Modal State
  const [rewardModalTarget, setRewardModalTarget] = useState<(GranularTarget & { rewards: Reward[] }) | null>(null);
  // Mappe richieste e oggetti da portare (azioni e step)
  const [contextModalTarget, setContextModalTarget] = useState<(GranularTarget & ActionContext) | null>(null);

  const [confirmModalConfig, setConfirmModalConfig] = useState<{
    title?: string;
    message: string;
    description?: string;
    confirmText?: string;
    cancelText?: string;
    variant?: "danger" | "warning" | "primary";
    onConfirm: () => void;
  } | null>(null);

  // Flattened lists across buckets — listType è la fonte di verità, garantito dal JSON
  const allLists = useMemo(() => {
    const list: List[] = [];
    (Object.keys(listsData) as ListType[]).forEach((type) => {
      listsData[type].forEach((item) => {
        list.push({ ...item, listType: (item.listType || type) as ListType } as List);
      });
    });
    return list;
  }, [listsData]);

  // Filtered lists for sidebar
  const filteredLists = useMemo(() => {
    const q = searchQuery.trim();
    return allLists.filter((l) => {
      const matchesFilter = activeFilter === "all" || l.listType === activeFilter;
      const matchesSearch = !q || getListSearchFields(l).some(f => fuzzyMatch(f, q));
      return matchesFilter && matchesSearch;
    });
  }, [allLists, activeFilter, searchQuery]);

  // Collapsible category groups state
  const [collapsedTypes, setCollapsedTypes] = useState<Record<string, boolean>>({});

  const toggleTypeCollapse = (type: ListType) => {
    setCollapsedTypes((prev) => ({
      ...prev,
      [type]: !prev[type],
    }));
  };

  // Grouped lists by listType for collapsible sections
  const groupedLists = useMemo(() => {
    const map = new Map<ListType, List[]>();
    LIST_TYPES_ORDER.forEach((t) => map.set(t, []));
    filteredLists.forEach((l) => {
      const key = l.listType as ListType;
      const arr = map.get(key);
      if (arr) {
        arr.push(l);
      } else {
        map.set(key, [l]);
      }
    });
    return map;
  }, [filteredLists]);

  const visibleGroups = useMemo(() => {
    return LIST_TYPES_ORDER.filter((type) => {
      const lists = groupedLists.get(type) || [];
      return lists.length > 0;
    });
  }, [groupedLists]);

  // Cambia quando una lista finisce nel cestino, per aggiornarne il contatore
  const [trashVersion, setTrashVersion] = useState(0);

  const {
    selectedList,
    updateSelectedList,
    handleCreateList,
    handleDuplicateList,
    handleDeleteList,
    handleRestoreFromTrash,
    handleResetCurrentList,
    handleResetCurrentLevel,
    handleAddLevel,
    handleRemoveLevel,
  } = useDevListEditor({
    listsData,
    setListsData,
    initialData,
    selectedListId,
    setSelectedListId,
    setActiveLevelNumber,
    onTrashChanged: () => setTrashVersion((v) => v + 1),
    setConfirmModalConfig,
  });

  // Active level within selected list
  const activeLevel = useMemo(() => {
    if (!selectedList) return null;
    return (
      selectedList.levels.find((lvl) => lvl.level === activeLevelNumber) ||
      selectedList.levels[0] ||
      null
    );
  }, [selectedList, activeLevelNumber]);

  // Validation for expedition index
  const expeditionIndexValidation = useMemo(() => {
    if (!selectedList || selectedList.listType !== "expedition")
      return null;
    return validateExpeditionIndex(
      selectedList.expeditionIndex,
      selectedList.id,
      listsData.expedition || [],
    );
  }, [selectedList, listsData.expedition]);

  // Requirement Confirmation (Save quantity from ItemQuantityModal)
  const handleConfirmRequirementQuantity = (quantity: number) => {
    if (!selectedList || !activeLevel || !itemToConfigure) return;
    const { item, editIndex } = itemToConfigure;

    updateSelectedList((prev) => {
      const levels = prev.levels.map((lvl) => {
        if (lvl.level !== activeLevel.level) return lvl;
        const reqs = [...lvl.requirementItemIds];
        if (editIndex !== undefined) {
          reqs[editIndex] = { ...reqs[editIndex], itemId: item.id, quantity };
        } else {
          const existingIdx = reqs.findIndex((r) => r.itemId === item.id);
          if (existingIdx >= 0) {
            reqs[existingIdx] = {
              ...reqs[existingIdx],
              itemId: item.id,
              quantity: reqs[existingIdx].quantity + quantity,
            };
          } else {
            reqs.push({ itemId: item.id, quantity });
          }
        }
        return { ...lvl, requirementItemIds: reqs };
      });
      return { ...prev, levels };
    });
    setItemToConfigure(null);
  };

  const handleConfirmRemoveRequirement = () => {
    if (!selectedList || !activeLevel || !itemToDelete) return;
    const { index } = itemToDelete;
    updateSelectedList((prev) => {
      const levels = prev.levels.map((lvl) => {
        if (lvl.level !== activeLevel.level) return lvl;
        return {
          ...lvl,
          requirementItemIds: lvl.requirementItemIds.filter(
            (_, i) => i !== index,
          ),
        };
      });
      return { ...prev, levels };
    });
    setItemToDelete(null);
  };

  // Add / Remove / Edit Action
  const handleStartAddAction = () => {
    setIsAddingAction(true);
    setNewActionEn("");
    setNewActionTranslations({});
  };

  const handleSaveNewAction = () => {
    if (!selectedList || !activeLevel) return;
    const cleanEn = newActionEn.trim();
    if (!cleanEn) {
      setIsAddingAction(false);
      setNewActionEn("");
      setNewActionTranslations({});
      return;
    }
    const translations: Record<string, ActionTranslation> = {};
    for (const [code, val] of Object.entries(newActionTranslations)) {
      const trimmed = val.trim();
      if (trimmed) translations[code] = { label: trimmed };
    }
    const newAction: CheckboxAction = {
      id: crypto.randomUUID(),
      label: cleanEn,
      ...(Object.keys(translations).length > 0 ? { translations } : {}),
    };
    updateSelectedList((prev) => {
      const levels = prev.levels.map((lvl) => {
        if (lvl.level !== activeLevel.level) return lvl;
        return {
          ...lvl,
          actions: [...(lvl.actions || []), newAction],
        };
      });
      return { ...prev, levels };
    });
    setNewActionEn("");
    setNewActionTranslations({});
    setIsAddingAction(false);
  };

  const handleRemoveAction = (actionId: string) => {
    if (!selectedList || !activeLevel) return;
    updateSelectedList((prev) => {
      const levels = prev.levels.map((lvl) => {
        if (lvl.level !== activeLevel.level) return lvl;
        return {
          ...lvl,
          actions: (lvl.actions || []).filter((a) => a.id !== actionId),
        };
      });
      return { ...prev, levels };
    });
    if (editingAction?.id === actionId) {
      setEditingAction(null);
    }
  };

  const handleSaveEditedAction = () => {
    if (!selectedList || !activeLevel || !editingAction) return;
    const cleanEn = editingAction.labelEn.trim();
    if (!cleanEn) {
      setEditingAction(null);
      return;
    }
    const cleanTranslations: Record<string, ActionTranslation> = {};
    for (const [code, val] of Object.entries(editingAction.translations)) {
      const trimmed = val.trim();
      if (trimmed) cleanTranslations[code] = { label: trimmed };
    }
    updateSelectedList((prev) => {
      const levels = prev.levels.map((lvl) => {
        if (lvl.level !== activeLevel.level) return lvl;
        return {
          ...lvl,
          actions: (lvl.actions || []).map((a) => {
            if (a.id !== editingAction.id) return a;
            return {
              ...a,
              label: cleanEn,
              ...(Object.keys(cleanTranslations).length > 0
                ? { translations: cleanTranslations }
                : { translations: undefined }),
            };
          }),
        };
      });
      return { ...prev, levels };
    });
    setEditingAction(null);
  };

  // Add / Remove / Edit Tiered Action
  const handleStartAddTieredAction = () => {
    setIsAddingTieredAction(true);
    setNewTieredEn("");
    setNewTieredTranslations({});
    setNewTieredIt("");
    setNewTieredSteps([
      { id: generateUUID(), labelEn: "Tier 1", labelIt: "Fase 1" },
      { id: generateUUID(), labelEn: "Tier 2", labelIt: "Fase 2" },
    ]);
  };

  const handleSaveNewTieredAction = () => {
    if (!selectedList || !activeLevel) return;
    const cleanEn = newTieredEn.trim();
    if (!cleanEn) {
      setIsAddingTieredAction(false);
      setNewTieredEn("");
      setNewTieredTranslations({});
      setNewTieredIt("");
      setNewTieredSteps([]);
      return;
    }

    const translations: Record<string, ActionTranslation> = {};
    for (const [code, val] of Object.entries(newTieredTranslations)) {
      const trimmed = val.trim();
      if (trimmed) translations[code] = { label: trimmed };
    }
    if (newTieredIt.trim() && !translations.it) {
      translations.it = { label: newTieredIt.trim() };
    }

    const validSteps: ActionStep[] = newTieredSteps
      .filter((s) => s.labelEn.trim() !== "")
      .map((s) => {
        const stepEn = s.labelEn.trim();
        const stepIt = s.labelIt.trim();
        return {
          id: s.id || generateUUID(),
          label: stepEn,
          ...(stepIt ? { translations: { it: { label: stepIt } } } : {}),
          ...(s.rewards && s.rewards.length > 0 ? { rewards: s.rewards } : {}),
          ...(s.maps && s.maps.length > 0 ? { maps: s.maps } : {}),
          ...(s.carryItems && s.carryItems.length > 0 ? { carryItems: s.carryItems } : {}),
        };
      });

    if (validSteps.length === 0) {
      validSteps.push({
        id: generateUUID(),
        label: cleanEn,
        ...(Object.keys(translations).length > 0 ? { translations } : {}),
      });
    }

    const newTieredAction: TieredAction = {
      id: generateUUID(),
      label: cleanEn,
      ...(Object.keys(translations).length > 0 ? { translations } : {}),
      steps: validSteps,
    };

    updateSelectedList((prev) => {
      const levels = prev.levels.map((lvl) => {
        if (lvl.level !== activeLevel.level) return lvl;
        return {
          ...lvl,
          tieredActions: [...(lvl.tieredActions || []), newTieredAction],
        };
      });
      return { ...prev, levels };
    });

    setNewTieredEn("");
    setNewTieredTranslations({});
    setNewTieredIt("");
    setNewTieredSteps([]);
    setIsAddingTieredAction(false);
  };

  const handleRemoveTieredAction = (actionId: string) => {
    if (!selectedList || !activeLevel) return;
    updateSelectedList((prev) => {
      const levels = prev.levels.map((lvl) => {
        if (lvl.level !== activeLevel.level) return lvl;
        return {
          ...lvl,
          tieredActions: (lvl.tieredActions || []).filter(
            (a) => a.id !== actionId,
          ),
        };
      });
      return { ...prev, levels };
    });
    if (editingTieredAction?.id === actionId) {
      setEditingTieredAction(null);
    }
  };

  const handleSaveEditedTieredAction = () => {
    if (!selectedList || !activeLevel || !editingTieredAction) return;
    const cleanEn = editingTieredAction.labelEn.trim();
    if (!cleanEn) {
      setEditingTieredAction(null);
      return;
    }

    const cleanTranslations: Record<string, ActionTranslation> = {};
    for (const [code, val] of Object.entries(editingTieredAction.translations)) {
      const trimmed = val.trim();
      if (trimmed) cleanTranslations[code] = { label: trimmed };
    }
    if (editingTieredAction.labelIt?.trim() && !cleanTranslations.it) {
      cleanTranslations.it = { label: editingTieredAction.labelIt.trim() };
    }

    const validSteps: ActionStep[] = editingTieredAction.steps
      .filter((s) => s.labelEn.trim() !== "")
      .map((s) => {
        const stepEn = s.labelEn.trim();
        const stepIt = s.labelIt.trim();
        return {
          id: s.id || generateUUID(),
          label: stepEn,
          ...(stepIt ? { translations: { it: { label: stepIt } } } : {}),
          ...(s.rewards && s.rewards.length > 0 ? { rewards: s.rewards } : {}),
          ...(s.maps && s.maps.length > 0 ? { maps: s.maps } : {}),
          ...(s.carryItems && s.carryItems.length > 0 ? { carryItems: s.carryItems } : {}),
        };
      });

    if (validSteps.length === 0) {
      validSteps.push({
        id: generateUUID(),
        label: cleanEn,
        ...(Object.keys(cleanTranslations).length > 0
          ? { translations: cleanTranslations }
          : {}),
      });
    }

    updateSelectedList((prev) => {
      const levels = prev.levels.map((lvl) => {
        if (lvl.level !== activeLevel.level) return lvl;
        return {
          ...lvl,
          tieredActions: (lvl.tieredActions || []).map((a) => {
            if (a.id !== editingTieredAction.id) return a;
            return {
              ...a,
              label: cleanEn,
              ...(Object.keys(cleanTranslations).length > 0
                ? { translations: cleanTranslations }
                : { translations: undefined }),
              steps: validSteps,
            };
          }),
        };
      });
      return { ...prev, levels };
    });
    setEditingTieredAction(null);
  };

  // Applica una modifica (ricompense e/o vincoli di contesto) all'elemento indicato da `target`
  // (livello, requisito, azione, scaglione salvato o in modifica).
  const applyGranularPatch = (target: GranularTarget, patch: Partial<Pick<ActionStep, "rewards" | "maps" | "carryItems">>) => {
    // Le chiavi con valore undefined vanno tolte, non lasciate nulle nel JSON
    const merge = <T extends object>(obj: T): T => {
      const next = { ...obj, ...patch } as Record<string, unknown>;
      for (const key of Object.keys(patch)) if (next[key] === undefined) delete next[key];
      return next as T;
    };

    if (target.type === "newTieredStep" && target.stepIndex !== undefined) {
      setNewTieredSteps((prev) => prev.map((s, i) => (i === target.stepIndex ? merge(s) : s)));
      return;
    }

    if (target.type === "editingTieredStep" && target.stepIndex !== undefined) {
      setEditingTieredAction((prev) =>
        prev ? { ...prev, steps: prev.steps.map((s, i) => (i === target.stepIndex ? merge(s) : s)) } : null,
      );
      return;
    }

    if (!selectedList || !activeLevel) return;

    updateSelectedList((prev) => {
      const levels = prev.levels.map((lvl) => {
        if (lvl.level !== activeLevel.level) return lvl;

        if (target.type === "level") return merge(lvl);

        if (target.type === "requirement" && target.itemId) {
          return {
            ...lvl,
            requirementItemIds: lvl.requirementItemIds.map((r) => (r.itemId === target.itemId ? merge(r) : r)),
          };
        }

        if (target.type === "action" && target.actionId) {
          return { ...lvl, actions: (lvl.actions || []).map((a) => (a.id === target.actionId ? merge(a) : a)) };
        }

        if (target.type === "tieredStep" && target.tieredId && target.stepId) {
          return {
            ...lvl,
            tieredActions: (lvl.tieredActions || []).map((t) =>
              t.id !== target.tieredId
                ? t
                : { ...t, steps: t.steps.map((s) => (s.id === target.stepId ? merge(s) : s)) },
            ),
          };
        }

        return lvl;
      });
      return { ...prev, levels };
    });
  };

  const handleSaveGranularRewards = (newRewards: Reward[]) => {
    if (!rewardModalTarget) return;
    applyGranularPatch(rewardModalTarget, { rewards: newRewards.length > 0 ? newRewards : undefined });
    setRewardModalTarget(null);
  };

  const handleSaveActionContext = (context: ActionContext) => {
    if (!contextModalTarget) return;
    applyGranularPatch(contextModalTarget, { maps: context.maps, carryItems: context.carryItems });
    setContextModalTarget(null);
  };

  // JSON Preview Generator
  const currentCategory = (selectedList?.listType || "workbench") as ListType;
  const showDateFields =
    !!selectedList &&
    (isExpedition(selectedList) ||
      isProject(selectedList) ||
      Boolean(selectedList.startDate || selectedList.expirationDate));
  // File con modifiche in bozza (anche se la lista modificata o eliminata non è più selezionata): è quello che
  // «Applica» deve scrivere. Con la selezione si sceglieva il file sbagliato dopo un'eliminazione.
  const { modified: modifiedTypes, target: targetCategory } = useMemo(
    () => listFilesToApply(listsData, initialData, currentCategory),
    [listsData, initialData, currentCategory],
  );
  const fileJsonContent = useMemo(() => {
    return buildListsFileContent(targetCategory, listsData[targetCategory] || []);
  }, [listsData, targetCategory]);

  const singleJsonContent = useMemo(() => {
    if (!selectedList) return "{}";
    return JSON.stringify(selectedList, null, 2);
  }, [selectedList]);

  const activeJsonToDisplay =
    previewTab === "file" ? fileJsonContent : singleJsonContent;
  // La scheda «Anteprima pass» esiste solo per un pass; altrimenti si ripiega sul JSON della lista
  const effectivePreviewTab = previewTab === "pass" && !(selectedList && isPass(selectedList)) ? "single" : previewTab;

  const handleCopyJson = () => {
    navigator.clipboard.writeText(activeJsonToDisplay);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadFile = () => {
    const filename = LIST_TYPE_CONFIG[targetCategory].filename;
    const blob = new Blob([fileJsonContent], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleResetDraft = () => {
    setConfirmModalConfig({
      title: "Ripristina Tutte le Liste",
      message: "Ripristinare tutte le liste ai dati di default?",
      description:
        "Eventuali modifiche locali non esportate per tutti i banchi, le spedizioni e i progetti verranno cancellate.",
      confirmText: "Ripristina Tutto",
      variant: "warning",
      onConfirm: resetAllDrafts,
    });
  };

  return (
    <DevStudioLayout
      title="Gestione Liste Sviluppatore"
      subtitle="Editor per Workbench, Spedizioni, Progetti e Quest con supporto multilingua e anteprima JSON live"
      icon={<Layers size={20} className="text-purple-500" />}
      onBack={onBack}
      headerActions={
        <DevStickyActionBar
          variant="header"
          onResetDraft={handleResetDraft}
          resetLabel="Reset Tutte le Bozze"
          resetTitle="Ripristina tutte le bozze ai file baseline"
          onCopyJson={handleCopyJson}
          copied={copied}
          onDownload={handleDownloadFile}
          downloadLabel={`Scarica ${LIST_TYPE_CONFIG[targetCategory].filename}`}
          downloadTitle={`Scarica ${LIST_TYPE_CONFIG[targetCategory].filename}`}
          downloadColor="emerald"
          isModified={modifiedTypes.length > 0}
          unappliedFilename={modifiedTypes.map((type) => LIST_TYPE_CONFIG[type].filename)}
          applyArtifactIds={
            targetCategory !== "custom"
              ? (modifiedTypes.length > 0 ? modifiedTypes : [targetCategory]).map((type) => `lists-${type}`)
              : undefined
          }
          applyLabel={
            modifiedTypes.length > 1
              ? `Applica ${modifiedTypes.length} file`
              : `Applica ${LIST_TYPE_CONFIG[targetCategory].filename}`
          }
          applyDisabled={modifiedTypes.length === 0}
          extraActions={
            <DevListsTrash refreshKey={trashVersion} onRestore={handleRestoreFromTrash} />
          }
        />
      }
      sidebar={
        <div className="flex flex-col h-full">
          {/* Filter Tabs */}
          <div className="pb-3 border-b border-gray-200 dark:border-gray-800 space-y-2">
            <div className="flex gap-1 overflow-x-auto pb-1">
              {(
                [
                  "all",
                  "workbench",
                  "expedition",
                  "project",
                  "quest",
                  "pass",
                ] as FilterType[]
              ).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setActiveFilter(f)}
                  className={cn(
                    "px-2.5 py-1 text-[11px] font-bold rounded-lg whitespace-nowrap transition-colors cursor-pointer",
                    activeFilter === f
                      ? "bg-purple-600 text-white shadow-xs"
                      : "bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700",
                  )}
                >
                  {f === "all" ? "Tutti" : LIST_TYPE_CONFIG[f].label}
                </button>
              ))}
            </div>

            {/* Search and Add */}
            <DevSearchFilterBar
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              placeholder="Cerca lista…"
              onCreateNew={() =>
                handleCreateList(
                  activeFilter === "all" ? "project" : activeFilter,
                )
              }
              createTitle="Crea nuova lista"
              className="p-0 border-0 bg-transparent space-y-1.5"
            />
          </div>

          {/* List Items (Grouped by Category) */}
          <div className="flex-1 overflow-y-auto p-2 space-y-2">
            {visibleGroups.length === 0 ? (
              <p className="p-4 text-xs text-center text-gray-400">
                Nessuna lista trovata.
              </p>
            ) : (
              visibleGroups.map((type) => {
                const config = LIST_TYPE_CONFIG[type];
                const listsInGroup = groupedLists.get(type) || [];
                const isCollapsed = Boolean(collapsedTypes[type]);
                const containsSelected = listsInGroup.some(
                  (l) => l.id === selectedListId,
                );

                return (
                  <div key={type} className="space-y-1">
                    {/* Collapsible Group Header */}
                    <button
                      type="button"
                      onClick={() => toggleTypeCollapse(type)}
                      className={cn(
                        "w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer select-none",
                        isCollapsed
                          ? "bg-gray-50/80 dark:bg-gray-800/40 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800"
                          : "text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800/60",
                      )}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="shrink-0">{config.icon}</span>
                        <span className="truncate">{config.label}</span>
                        <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold bg-gray-200/70 dark:bg-gray-700/60 text-gray-600 dark:text-gray-300">
                          {listsInGroup.length}
                        </span>
                        {containsSelected && isCollapsed && (
                          <span
                            className="w-1.5 h-1.5 rounded-full bg-purple-600 dark:bg-purple-400 shrink-0"
                            title="Contiene la lista selezionata"
                          />
                        )}
                      </div>
                      <ChevronDown
                        size={14}
                        className={cn(
                          "text-gray-400 transition-transform duration-200 shrink-0",
                          isCollapsed && "-rotate-90",
                        )}
                      />
                    </button>

                    {/* Group Items */}
                    {!isCollapsed && (
                      <div className="space-y-1 pl-1">
                        {listsInGroup.map((list) => (
                          <DevListCard
                            key={list.id}
                            list={list}
                            isSelected={list.id === selectedListId}
                            expeditionLists={listsData.expedition || []}
                            typeIcon={config.icon}
                            onSelect={() => {
                              setSelectedListId(list.id);
                              setActiveLevelNumber(1);
                              // un pass si apre direttamente sull'anteprima della sua pagina
                              if (isPass(list)) setPreviewTab("pass");
                            }}
                            onDuplicate={(e) => {
                              e.stopPropagation();
                              handleDuplicateList(list);
                            }}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      }
      previewTitle="Anteprima JSON"
      previewIcon={<FileJson size={16} className="text-blue-400" />}
      previewBadge={
        <div className="flex gap-1">
          <button
            type="button"
            onClick={() => setPreviewTab("file")}
            className={cn(
              "px-2 py-0.5 text-[10px] font-bold rounded-md transition-colors cursor-pointer",
              effectivePreviewTab === "file"
                ? "bg-blue-600 text-white"
                : "bg-gray-800 text-gray-400 hover:text-gray-200",
            )}
          >
            File ({LIST_TYPE_CONFIG[currentCategory].filename})
          </button>
          <button
            type="button"
            onClick={() => setPreviewTab("single")}
            className={cn(
              "px-2 py-0.5 text-[10px] font-bold rounded-md transition-colors cursor-pointer",
              effectivePreviewTab === "single"
                ? "bg-blue-600 text-white"
                : "bg-gray-800 text-gray-400 hover:text-gray-200",
            )}
          >
            Singola
          </button>
          {selectedList && isPass(selectedList) && (
            <button
              type="button"
              onClick={() => setPreviewTab("pass")}
              className={cn(
                "px-2 py-0.5 text-[10px] font-bold rounded-md transition-colors cursor-pointer",
                effectivePreviewTab === "pass"
                  ? "bg-purple-600 text-white"
                  : "bg-gray-800 text-gray-400 hover:text-gray-200",
              )}
            >
              Anteprima pass
            </button>
          )}
        </div>
      }
      previewContent={
        effectivePreviewTab === "pass" && selectedList && isPass(selectedList) ? (
          <DevPassPreview key={selectedList.id} pass={selectedList} />
        ) : (
        <div className="h-full flex flex-col">
          <pre className="flex-1 p-4 text-[11px] font-mono leading-relaxed overflow-auto bg-gray-950 text-gray-300 select-all">
            {activeJsonToDisplay}
          </pre>
        </div>
        )
      }
    >
      {/* Central Editor Area */}
      {!selectedList ? (
        <div className="h-full flex flex-col items-center justify-center text-center p-8 text-gray-400 space-y-3">
          <Layers size={40} className="text-gray-300 dark:text-gray-700" />
          <p className="text-sm font-medium">
            Seleziona una lista dalla sidebar o creane una nuova per iniziare
            l'editing.
          </p>
        </div>
      ) : (
        <div className="space-y-6 max-w-4xl">
          {/* Header Card with Metadata */}
          <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-[24px] p-5 shadow-xs space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800">
              <div className="flex items-center gap-2.5">
                <span className="p-2 rounded-xl bg-purple-100 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400">
                  {LIST_TYPE_CONFIG[selectedList.listType as ListType].icon}
                </span>
                <div>
                  <h2 className="text-base font-black text-gray-900 dark:text-gray-100">
                    {getListName(selectedList, language)}
                  </h2>
                  <span className="text-[11px] font-mono text-gray-400">
                    {selectedList.id}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    selectedList && handleDuplicateList(selectedList)
                  }
                  className="flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-xl transition-colors cursor-pointer"
                  title="Duplica questa lista creando una copia modificabile"
                >
                  <Copy size={13} />
                  <span>Duplica</span>
                </button>
                <button
                  type="button"
                  onClick={handleResetCurrentList}
                  className="flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-xl transition-colors cursor-pointer"
                  title="Ripristina questa lista ai valori originali"
                >
                  <RotateCcw size={13} />
                  <span>Ripristina</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleDeleteList(selectedList.id, selectedList.listType as ListType)
                  }
                  className="p-2 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl transition-colors cursor-pointer"
                  title="Elimina lista"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>

            {/* Basic Info Fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {/* ID */}
              <div>
                <label className="text-[11px] font-bold text-gray-700 dark:text-gray-300 block mb-1">
                  ID Lista (Univoco)
                </label>
                <input
                  type="text"
                  value={selectedList.id}
                  onChange={(e) =>
                    updateSelectedList((prev) => ({
                      ...prev,
                      id: e.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 text-xs bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl font-mono"
                />
              </div>

              {/* Tipologia */}
              <div>
                <label className="text-[11px] font-bold text-gray-700 dark:text-gray-300 block mb-1">
                  Tipologia (listType)
                </label>
                <select
                  value={selectedList.listType}
                  onChange={(e) => {
                    const newType = e.target.value as ListType;
                    // verso 'expedition' si parte dal primo indice libero, non da 1
                    const usedIndices = (listsData.expedition || [])
                      .filter(isExpedition)
                      .map((e) => e.expeditionIndex);
                    let nextIndex = 1;
                    while (usedIndices.includes(nextIndex)) nextIndex++;
                    updateSelectedList((prev) =>
                      withListType(prev, newType, nextIndex),
                    );
                  }}
                  className="w-full px-3 py-2 text-xs bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl font-bold"
                >
                  <option value="workbench">Workbench (Banchi)</option>
                  <option value="expedition">
                    Expedition (Spedizioni / Prestigio)
                  </option>
                  <option value="project">Project (Progetti)</option>
                  <option value="quest">Quest (Missioni / Contratti)</option>
                  <option value="pass">Pass (Reward Pass)</option>
                </select>
              </div>

              {/* Multilingua: Nome EN / Default */}
              <div className="sm:col-span-2">
                <label className="text-[11px] font-bold text-gray-700 dark:text-gray-300 flex items-center justify-between mb-1">
                  <span>Nome Principale (EN / Default)</span>
                  <span className="text-[10px] font-mono text-gray-400">
                    en
                  </span>
                </label>
                <input
                  type="text"
                  value={selectedList.name}
                  onChange={(e) =>
                    updateSelectedList((prev) => ({
                      ...prev,
                      name: e.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 text-xs bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl font-medium"
                />
              </div>

              {/* Multilingua: Selettore lingua a pillole orizzontali */}
              <div className="sm:col-span-2 space-y-1.5">
                <label className="text-[11px] font-bold text-gray-700 dark:text-gray-300 flex items-center gap-1">
                  <Languages size={13} className="text-blue-500" />
                  Lingua di Traduzione
                </label>
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {LIST_TRANSLATION_LANGUAGES.map((lang) => {
                    const isSelected = selectedListTransLang === lang.code;
                    const hasTranslation = Boolean(
                      selectedList.translations?.[lang.code]?.name ||
                      selectedList.translations?.[lang.code]?.description,
                    );
                    return (
                      <button
                        key={lang.code}
                        type="button"
                        onClick={() => setSelectedListTransLang(lang.code)}
                        className={cn(
                          'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer active:scale-95',
                          isSelected
                            ? 'bg-blue-600 text-white shadow-xs'
                            : 'bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300',
                        )}
                      >
                        <span>{lang.flag}</span>
                        <span>{lang.label}</span>
                        <span className="text-[10px] opacity-75 uppercase">({lang.code})</span>
                        {hasTranslation && (
                          <span
                            className={cn(
                              'w-2 h-2 rounded-full',
                              isSelected ? 'bg-white' : 'bg-emerald-500',
                            )}
                            title="Traduzione presente"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Multilingua: Traduzione Nome per la lingua selezionata */}
              {(() => {
                const currentLangObj = LIST_TRANSLATION_LANGUAGES.find((l) => l.code === selectedListTransLang) || {
                  code: selectedListTransLang,
                  label: selectedListTransLang.toUpperCase(),
                  flag: '🌐',
                };
                return (
                  <div className="sm:col-span-2">
                    <label className="text-[11px] font-bold text-gray-700 dark:text-gray-300 flex items-center justify-between mb-1">
                      <span className="flex items-center gap-1">
                        <Languages size={13} className="text-blue-500" />
                        Traduzione Nome ({currentLangObj.flag} {currentLangObj.label})
                      </span>
                      <span className="text-[10px] font-mono text-blue-500 font-bold uppercase">
                        {currentLangObj.code}
                      </span>
                    </label>
                    <input
                      type="text"
                      placeholder={selectedList.name}
                      value={selectedList.translations?.[selectedListTransLang]?.name || ""}
                      onChange={(e) => {
                        const val = e.target.value;
                        updateSelectedList((prev) => {
                          const prevTr = prev.translations || {};
                          const currentLangTr = prevTr[selectedListTransLang] || {};
                          const nextLangTr = {
                            ...currentLangTr,
                            name: val.trim() ? val : undefined,
                          };
                          if (!nextLangTr.name && !nextLangTr.description) {
                            const { [selectedListTransLang]: _dropped, ...rest } = prevTr;
                            void _dropped;
                            return {
                              ...prev,
                              translations: Object.keys(rest).length > 0 ? rest : undefined,
                            };
                          }
                          return {
                            ...prev,
                            translations: {
                              ...prevTr,
                              [selectedListTransLang]: nextLangTr,
                            },
                          };
                        });
                      }}
                      className="w-full px-3 py-2 text-xs bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl font-medium"
                    />
                  </div>
                );
              })()}

              {/* Multilingua: Descrizione EN */}
              <div className="sm:col-span-2">
                <label className="text-[11px] font-bold text-gray-700 dark:text-gray-300 block mb-1">
                  Descrizione (EN / Default)
                </label>
                <textarea
                  rows={2}
                  value={selectedList.description || ""}
                  onChange={(e) =>
                    updateSelectedList((prev) => ({
                      ...prev,
                      description: e.target.value || undefined,
                    }))
                  }
                  className="w-full px-3 py-1.5 text-xs bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl font-medium resize-none"
                />
              </div>

              {/* Multilingua: Descrizione per la lingua selezionata */}
              {(() => {
                const currentLangObj = LIST_TRANSLATION_LANGUAGES.find((l) => l.code === selectedListTransLang) || {
                  code: selectedListTransLang,
                  label: selectedListTransLang.toUpperCase(),
                  flag: '🌐',
                };
                return (
                  <div className="sm:col-span-2">
                    <label className="text-[11px] font-bold text-gray-700 dark:text-gray-300 flex items-center gap-1 mb-1">
                      <Languages size={13} className="text-blue-500" />
                      Descrizione ({currentLangObj.flag} {currentLangObj.label})
                    </label>
                    <textarea
                      rows={2}
                      placeholder={selectedList.description || ""}
                      value={selectedList.translations?.[selectedListTransLang]?.description || ""}
                      onChange={(e) => {
                        const val = e.target.value;
                        updateSelectedList((prev) => {
                          const prevTr = prev.translations || {};
                          const currentLangTr = prevTr[selectedListTransLang] || {};
                          const nextLangTr = {
                            ...currentLangTr,
                            description: val.trim() ? val : undefined,
                          };
                          if (!nextLangTr.name && !nextLangTr.description) {
                            const { [selectedListTransLang]: _dropped, ...rest } = prevTr;
                            void _dropped;
                            return {
                              ...prev,
                              translations: Object.keys(rest).length > 0 ? rest : undefined,
                            };
                          }
                          return {
                            ...prev,
                            translations: {
                              ...prevTr,
                              [selectedListTransLang]: nextLangTr,
                            },
                          };
                        });
                      }}
                      className="w-full px-3 py-1.5 text-xs bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl font-medium resize-none"
                    />
                  </div>
                );
              })()}

              {selectedList.listType === "pass" && (
                <DevPassSection
                  selectedList={selectedList}
                  updateSelectedList={updateSelectedList}
                />
              )}

              {selectedList.listType === "expedition" && (
                <div className="sm:col-span-2 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold text-gray-700 dark:text-gray-300 block">
                      Indice Spedizione (Progressivo: 1, 2, 3...)
                    </label>
                    {expeditionIndexValidation &&
                      !expeditionIndexValidation.isValid && (
                        <span className="text-[10px] font-bold text-red-600 dark:text-red-400 uppercase tracking-wider">
                          Indice non valido
                        </span>
                      )}
                  </div>
                  <input
                    type="number"
                    min="1"
                    value={selectedList.expeditionIndex ?? ""}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      updateSelectedList((prev) => ({
                        ...prev,
                        expeditionIndex: isNaN(val) ? 0 : val,
                      }));
                    }}
                    className={cn(
                      "w-full px-3 py-2 text-xs bg-gray-50 dark:bg-gray-800 border rounded-xl font-bold transition-colors",
                      expeditionIndexValidation &&
                        !expeditionIndexValidation.isValid
                        ? "border-red-500 dark:border-red-500 focus:ring-2 focus:ring-red-400 text-red-700 dark:text-red-300"
                        : "border-gray-200 dark:border-gray-700 focus:ring-2 focus:ring-purple-500 text-gray-900 dark:text-gray-100",
                    )}
                  />
                  {expeditionIndexValidation &&
                    !expeditionIndexValidation.isValid && (
                      <div className="flex items-start gap-1.5 p-2.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 rounded-xl text-xs text-red-700 dark:text-red-300">
                        <AlertCircle size={14} className="shrink-0 mt-0.5" />
                        <p className="font-medium text-[11px] leading-tight">
                          {expeditionIndexValidation.error}
                        </p>
                      </div>
                    )}
                </div>
              )}
            </div>

            <DevListIssues list={selectedList} />

            {/* Toggle extractionWiped */}
            <div className="pt-2 border-t border-gray-100 dark:border-gray-800">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(selectedList.extractionWiped)}
                  onChange={(e) =>
                    updateSelectedList((prev) => ({
                      ...prev,
                      extractionWiped: e.target.checked,
                    }))
                  }
                  className="mt-0.5 w-4 h-4 rounded text-amber-500 focus:ring-amber-400 border-gray-300 dark:border-gray-700 cursor-pointer"
                />
                <div>
                  <span className="text-xs font-bold text-gray-800 dark:text-gray-200">
                    Soggetto a Wipe di Estrazione (extractionWiped)
                  </span>
                  <p className="text-[10px] text-gray-400">
                    Se attivo, il progresso di questa lista viene azzerato durante il reset post-estrazione.
                  </p>
                </div>
              </label>
            </div>

            {/* Date: servono a spedizioni e progetti (finestre temporali); per banchi e quest solo se già valorizzate */}
            {showDateFields && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2 border-t border-gray-100 dark:border-gray-800">
              <IsoDateTimeField
                label="Data Inizio Finestra (Apertura)"
                value={selectedList.startDate}
                onChange={(val) =>
                  updateSelectedList((prev) => ({ ...prev, startDate: val }))
                }
              />
              <IsoDateTimeField
                label="Data Scadenza / Partenza (Chiusura)"
                value={selectedList.expirationDate}
                onChange={(val) =>
                  updateSelectedList((prev) => ({
                    ...prev,
                    expirationDate: val,
                  }))
                }
              />
            </div>
            )}
          </div>

          {/* Level Tabs & Level Content */}
          <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-[24px] p-5 shadow-xs space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800">
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {selectedList.levels.map((lvl) => (
                  <button
                    key={lvl.level}
                    type="button"
                    onClick={() => setActiveLevelNumber(lvl.level)}
                    className={cn(
                      "px-3.5 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer",
                      activeLevelNumber === lvl.level
                        ? "bg-purple-600 text-white shadow-xs scale-105"
                        : "bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700",
                    )}
                  >
                    Livello {lvl.level}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={handleAddLevel}
                  className="p-1.5 bg-gray-100 dark:bg-gray-800 hover:bg-purple-50 dark:hover:bg-purple-950/40 text-gray-600 dark:text-gray-300 hover:text-purple-600 rounded-xl transition-colors cursor-pointer"
                  title="Aggiungi Livello"
                >
                  <Plus size={16} />
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleResetCurrentLevel(activeLevelNumber)}
                  className="text-xs font-bold text-gray-600 dark:text-gray-400 hover:text-purple-600 px-2 py-1 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer flex items-center gap-1"
                  title={`Ripristina il Livello ${activeLevelNumber} ai dati originali`}
                >
                  <RotateCcw size={12} />
                  <span>Ripristina Livello {activeLevelNumber}</span>
                </button>

                {selectedList.levels.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveLevel(activeLevelNumber)}
                    className="text-xs font-bold text-rose-500 hover:text-rose-600 px-2 py-1 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
                  >
                    Elimina Livello {activeLevelNumber}
                  </button>
                )}
              </div>
            </div>

            {/* Level Content Editor */}
            {activeLevel && (
              <div className="space-y-6">
                {/* Un Reward Pass è solo un tracker di tier e ricompense: niente materiali, azioni o scaglioni */}
                {selectedList.listType !== "pass" && (
                  <>
                {/* 1. Requirement Materials */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider flex items-center gap-1.5">
                      <Package size={14} className="text-purple-500" />
                      Materiali Richiesti (
                      {activeLevel.requirementItemIds.length})
                    </h3>
                    <button
                      type="button"
                      onClick={() => setIsPickerOpen(true)}
                      className="flex items-center gap-1 px-3 py-1.5 bg-purple-50 dark:bg-purple-950/40 hover:bg-purple-100 text-purple-700 dark:text-purple-300 text-xs font-bold rounded-xl transition-colors cursor-pointer"
                    >
                      <Plus size={13} />
                      <span>Aggiungi Materiale</span>
                    </button>
                  </div>

                  {activeLevel.requirementItemIds.length === 0 ? (
                    <div className="p-4 bg-gray-50 dark:bg-gray-800/40 rounded-2xl border border-dashed border-gray-200 dark:border-gray-800 text-center text-xs text-gray-400">
                      Nessun materiale richiesto per questo livello.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {activeLevel.requirementItemIds.map((req, index) => {
                        const item = itemsMap[req.itemId];
                        const itemName = item
                          ? getItemName(item, language)
                          : req.itemId;
                        return (
                          <div
                            key={`${req.itemId}-${index}`}
                            className="p-2.5 bg-gray-50 dark:bg-gray-800/70 border border-gray-200 dark:border-gray-700 rounded-2xl flex flex-col gap-2 group hover:border-gray-300 dark:hover:border-gray-600 transition-colors"
                          >
                            <div className="flex items-center justify-between gap-3">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div className="w-10 h-10 shrink-0">
                                  <ItemCardFrameV2
                                    icon={item?.icon}
                                    rarity={item?.rarity || "Common"}
                                    itemType={item?.item_type}
                                    subcategory={item?.subcategory}
                                    compact
                                    borderRadius={12}
                                  />
                                </div>
                                <div className="min-w-0">
                                  <p className="text-xs font-bold text-gray-900 dark:text-gray-100 truncate">
                                    {itemName}
                                  </p>
                                  <span className="text-[10px] font-mono text-gray-400">
                                    {req.itemId}
                                  </span>
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <span className="text-xs font-black px-2.5 py-1 rounded-xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 border border-blue-200/60 dark:border-blue-800/60">
                                  ×{req.quantity}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRewardModalTarget({
                                      type: "requirement",
                                      title: `Ricompense: ${itemName}`,
                                      subtitle: `Consegna di ${req.quantity}x ${itemName} (${req.itemId}) — Livello ${activeLevel.level}`,
                                      itemId: req.itemId,
                                      rewards: req.rewards || [],
                                    });
                                  }}
                                  className={cn(
                                    "w-8 h-8 rounded-full border transition-colors flex items-center justify-center cursor-pointer shadow-2xs relative",
                                    (req.rewards?.length ?? 0) > 0
                                      ? "bg-violet-600 text-white border-violet-600 hover:bg-violet-700"
                                      : "bg-violet-50/80 dark:bg-violet-950/40 text-violet-600 dark:text-violet-400 border-violet-200 dark:border-violet-800 hover:bg-violet-100 dark:hover:bg-violet-900/60",
                                  )}
                                  title="Gestisci ricompense per questo materiale"
                                >
                                  <Gift size={13} />
                                  {(req.rewards?.length ?? 0) > 0 && (
                                    <span className="absolute -top-1 -right-1 w-4 h-4 bg-emerald-500 text-white text-[9px] font-black rounded-full flex items-center justify-center border border-white dark:border-gray-900">
                                      {req.rewards!.length}
                                    </span>
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const baseInfo = item || {
                                      id: req.itemId,
                                      name: req.itemId,
                                      description: "",
                                      rarity: "Common",
                                      item_type: "Material",
                                      icon: null,
                                      subcategory: null,
                                      value: 0,
                                      workbench: null,
                                      loot_area: null,
                                      stack_size: null,
                                    };
                                    setItemToConfigure({
                                      item: baseInfo,
                                      initialQty: req.quantity,
                                      editIndex: index,
                                    });
                                  }}
                                  className="w-8 h-8 rounded-full bg-blue-50/80 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800 hover:bg-blue-100 dark:hover:bg-blue-900/60 transition-colors flex items-center justify-center cursor-pointer shadow-2xs"
                                  title="Modifica quantità"
                                >
                                  <Pencil size={13} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setItemToDelete({
                                      index,
                                      itemId: req.itemId,
                                      name: itemName,
                                      info: item,
                                    });
                                  }}
                                  className="w-8 h-8 rounded-full bg-red-50/80 dark:bg-red-950/40 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800 hover:bg-red-100 dark:hover:bg-red-900/60 transition-colors flex items-center justify-center cursor-pointer shadow-2xs"
                                  title="Rimuovi"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            </div>

                            {/* Rewards Preview Badges */}
                            {req.rewards && req.rewards.length > 0 && (
                              <div className="flex items-center gap-1 flex-wrap pt-1 border-t border-gray-100 dark:border-gray-800/80">
                                <span className="text-[10px] font-bold text-violet-600 dark:text-violet-400 flex items-center gap-0.5">
                                  <Gift size={10} /> Ricompense:
                                </span>
                                {req.rewards.map((r, rIdx) => (
                                  <RewardBadge key={rIdx} reward={r} size="xs" />
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* 1 bis. Requisiti su altre liste (#87) */}
                <DevLevelRequirements
                  requires={activeLevel.requires ?? []}
                  lists={allLists}
                  currentListId={selectedList.id}
                  onChange={(next) =>
                    updateSelectedList((prev) => ({
                      ...prev,
                      levels: prev.levels.map((lvl) => {
                        if (lvl.level !== activeLevel.level) return lvl;
                        const { requires: previous, ...rest } = lvl;
                        void previous;
                        return next.length > 0 ? { ...rest, requires: next } : rest;
                      }),
                    }))
                  }
                />

                {/* 2. Requirement Actions (Checkbox Tasks) */}
                <div className="space-y-3 pt-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider flex items-center gap-1.5">
                      <CheckSquare size={14} className="text-blue-500" />
                      Azioni / Obiettivi Task (
                      {activeLevel.actions?.length || 0})
                    </h3>
                    {!isAddingAction && (
                      <button
                        type="button"
                        onClick={handleStartAddAction}
                        className="flex items-center gap-1 px-3 py-1.5 bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 text-blue-700 dark:text-blue-300 text-xs font-bold rounded-xl transition-colors cursor-pointer"
                      >
                        <Plus size={13} />
                        <span>Aggiungi Azione</span>
                      </button>
                    )}
                  </div>

                  {/* Inline Add Action Form */}
                  {isAddingAction && (
                    <div className="p-3 bg-blue-50/50 dark:bg-blue-950/30 border border-blue-400 dark:border-blue-600 rounded-2xl space-y-2.5 shadow-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-blue-700 dark:text-blue-300 flex items-center gap-1.5">
                          <Plus size={13} />
                          Nuova Azione / Task
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={handleSaveNewAction}
                            disabled={!newActionEn.trim()}
                            className="px-2.5 py-1 rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 text-xs font-bold transition-colors flex items-center gap-1 cursor-pointer shadow-2xs"
                            title="Aggiungi"
                          >
                            <Check size={13} />
                            <span>Aggiungi</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setIsAddingAction(false);
                              setNewActionEn("");
                              setNewActionTranslations({});
                            }}
                            className="w-7 h-7 rounded-lg bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors flex items-center justify-center cursor-pointer"
                            title="Annulla"
                          >
                            <X size={13} />
                          </button>
                        </div>
                      </div>
                      {/* Pillole lingua per l'azione */}
                      <div className="flex items-center gap-1 overflow-x-auto pb-1">
                        {LIST_TRANSLATION_LANGUAGES.map((lang) => {
                          const isSelected = actionTransLang === lang.code;
                          const hasTranslation = Boolean(newActionTranslations[lang.code]?.trim());
                          return (
                            <button
                              key={lang.code}
                              type="button"
                              onClick={() => setActionTransLang(lang.code)}
                              className={cn(
                                'inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold transition-all shrink-0 cursor-pointer',
                                isSelected
                                  ? 'bg-blue-600 text-white shadow-2xs'
                                  : 'bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300',
                              )}
                            >
                              <span>{lang.flag}</span>
                              <span className="uppercase">{lang.code}</span>
                              {hasTranslation && (
                                <span
                                  className={cn('w-1.5 h-1.5 rounded-full', isSelected ? 'bg-white' : 'bg-emerald-500')}
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>
                      <div className="grid grid-cols-1 gap-2">
                        <div>
                          <label className="text-[10px] font-bold text-gray-600 dark:text-gray-400 block mb-0.5">
                            Descrizione EN (Default)
                          </label>
                          <input
                            type="text"
                            autoFocus
                            value={newActionEn}
                            onChange={(e) => setNewActionEn(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") handleSaveNewAction();
                              if (e.key === "Escape") {
                                setIsAddingAction(false);
                                setNewActionEn("");
                                setNewActionTranslations({});
                              }
                            }}
                            className="w-full px-2.5 py-1.5 bg-white dark:bg-gray-800 border border-blue-300 dark:border-blue-700 rounded-xl text-xs text-gray-800 dark:text-gray-100 font-medium focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                            placeholder="e.g. Deposit 100 Seeds"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-gray-600 dark:text-gray-400 flex items-center gap-1 mb-0.5">
                            <Languages size={11} className="text-blue-500" />
                            Traduzione ({actionTransLang.toUpperCase()})
                          </label>
                          <input
                            type="text"
                            value={newActionTranslations[actionTransLang] || ""}
                            onChange={(e) =>
                              setNewActionTranslations((prev) => ({
                                ...prev,
                                [actionTransLang]: e.target.value,
                              }))
                            }
                            onKeyDown={(e) => {
                              if (e.key === "Enter") handleSaveNewAction();
                              if (e.key === "Escape") {
                                setIsAddingAction(false);
                                setNewActionEn("");
                                setNewActionTranslations({});
                              }
                            }}
                            className="w-full px-2.5 py-1.5 bg-white dark:bg-gray-800 border border-blue-300 dark:border-blue-700 rounded-xl text-xs text-gray-800 dark:text-gray-100 font-medium focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                            placeholder={newActionEn ? `Traduzione di "${newActionEn}" in ${actionTransLang.toUpperCase()}` : `es. Traduzione in ${actionTransLang.toUpperCase()}`}
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {(!activeLevel.actions || activeLevel.actions.length === 0) &&
                  !isAddingAction ? (
                    <div className="p-3 bg-gray-50 dark:bg-gray-800/40 rounded-2xl border border-dashed border-gray-200 dark:border-gray-800 text-center text-xs text-gray-400">
                      Nessuna azione richiesta per questo livello.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {activeLevel.actions?.map((action) => {
                        const isEditing = editingAction?.id === action.id;
                        if (isEditing) {
                          return (
                            <div
                              key={action.id}
                              className="p-3 bg-blue-50/50 dark:bg-blue-950/30 border border-blue-300 dark:border-blue-700 rounded-2xl space-y-2.5 shadow-xs"
                            >
                              <div className="flex items-center justify-between">
                                <span className="text-[11px] font-bold text-blue-700 dark:text-blue-300 flex items-center gap-1.5">
                                  <Pencil size={12} />
                                  Modifica Azione ({action.id.slice(0, 8)}…)
                                </span>
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={handleSaveEditedAction}
                                    disabled={!editingAction.labelEn.trim()}
                                    className="px-2.5 py-1 rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 text-xs font-bold transition-colors flex items-center gap-1 cursor-pointer shadow-2xs"
                                    title="Salva modifiche"
                                  >
                                    <Check size={13} />
                                    <span>Salva</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingAction(null)}
                                    className="w-7 h-7 rounded-lg bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors flex items-center justify-center cursor-pointer"
                                    title="Annulla"
                                  >
                                    <X size={13} />
                                  </button>
                                </div>
                              </div>
                              {/* Pillole lingua per la modifica dell'azione */}
                              <div className="flex items-center gap-1 overflow-x-auto pb-1">
                                {LIST_TRANSLATION_LANGUAGES.map((lang) => {
                                  const isSelected = actionTransLang === lang.code;
                                  const hasTranslation = Boolean(editingAction.translations[lang.code]?.trim());
                                  return (
                                    <button
                                      key={lang.code}
                                      type="button"
                                      onClick={() => setActionTransLang(lang.code)}
                                      className={cn(
                                        'inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold transition-all shrink-0 cursor-pointer',
                                        isSelected
                                          ? 'bg-blue-600 text-white shadow-2xs'
                                          : 'bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300',
                                      )}
                                    >
                                      <span>{lang.flag}</span>
                                      <span className="uppercase">{lang.code}</span>
                                      {hasTranslation && (
                                        <span
                                          className={cn('w-1.5 h-1.5 rounded-full', isSelected ? 'bg-white' : 'bg-emerald-500')}
                                        />
                                      )}
                                    </button>
                                  );
                                })}
                              </div>
                              <div className="grid grid-cols-1 gap-2">
                                <div>
                                  <label className="text-[10px] font-bold text-gray-600 dark:text-gray-400 block mb-0.5">
                                    Descrizione EN (Default)
                                  </label>
                                  <input
                                    type="text"
                                    autoFocus
                                    value={editingAction.labelEn}
                                    onChange={(e) =>
                                      setEditingAction({
                                        ...editingAction,
                                        labelEn: e.target.value,
                                      })
                                    }
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter")
                                        handleSaveEditedAction();
                                      if (e.key === "Escape")
                                        setEditingAction(null);
                                    }}
                                    className="w-full px-2.5 py-1.5 bg-white dark:bg-gray-800 border border-blue-300 dark:border-blue-700 rounded-xl text-xs text-gray-800 dark:text-gray-100 font-medium focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                                  />
                                </div>
                                <div>
                                  <label className="text-[10px] font-bold text-gray-600 dark:text-gray-400 flex items-center gap-1 mb-0.5">
                                    <Languages
                                      size={11}
                                      className="text-blue-500"
                                    />
                                    Traduzione ({actionTransLang.toUpperCase()})
                                  </label>
                                  <input
                                    type="text"
                                    value={editingAction.translations[actionTransLang] || ""}
                                    placeholder={editingAction.labelEn}
                                    onChange={(e) =>
                                      setEditingAction({
                                        ...editingAction,
                                        translations: {
                                          ...editingAction.translations,
                                          [actionTransLang]: e.target.value,
                                        },
                                      })
                                    }
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter")
                                        handleSaveEditedAction();
                                      if (e.key === "Escape")
                                        setEditingAction(null);
                                    }}
                                    className="w-full px-2.5 py-1.5 bg-white dark:bg-gray-800 border border-blue-300 dark:border-blue-700 rounded-xl text-xs text-gray-800 dark:text-gray-100 font-medium focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                                  />
                                </div>
                              </div>
                            </div>
                          );
                        }

                        return (
                          <div
                            key={action.id}
                            className="p-2.5 bg-gray-50 dark:bg-gray-800/70 border border-gray-200 dark:border-gray-700 rounded-2xl flex flex-col gap-2"
                          >
                            <div className="flex items-center justify-between gap-3">
                              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                <span className="w-2 h-2 rounded-full bg-blue-500 shrink-0" />
                                <div className="min-w-0 flex-1">
                                  <p className="text-xs text-gray-800 dark:text-gray-200 font-medium truncate">
                                    {getActionLabel(action, language)}
                                  </p>
                                  {action.translations && Object.keys(action.translations).length > 0 && (
                                    <div className="flex items-center gap-1 mt-0.5 flex-wrap">
                                      {Object.entries(action.translations).map(([langCode, tr]) =>
                                        tr.label ? (
                                          <span
                                            key={langCode}
                                            className="text-[9px] font-bold uppercase px-1 py-0.2 rounded bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300"
                                            title={tr.label}
                                          >
                                            {langCode}: {tr.label}
                                          </span>
                                        ) : null,
                                      )}
                                    </div>
                                  )}
                                </div>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span className="text-[10px] font-mono text-gray-400">
                                  {action.id.slice(0, 8)}…
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRewardModalTarget({
                                      type: "action",
                                      title: `Ricompense Azione: ${action.label}`,
                                      subtitle: `Azione ID: ${action.id.slice(0, 8)}… — Livello ${activeLevel.level}`,
                                      actionId: action.id,
                                      rewards: action.rewards || [],
                                    });
                                  }}
                                  className={cn(
                                    "w-7 h-7 rounded-full border transition-colors flex items-center justify-center cursor-pointer shadow-2xs relative",
                                    (action.rewards?.length ?? 0) > 0
                                      ? "bg-violet-600 text-white border-violet-600 hover:bg-violet-700"
                                      : "bg-violet-50/80 dark:bg-violet-950/40 text-violet-600 dark:text-violet-400 border-violet-200 dark:border-violet-800 hover:bg-violet-100 dark:hover:bg-violet-900/60",
                                  )}
                                  title="Gestisci ricompense per questa azione"
                                >
                                  <Gift size={12} />
                                  {(action.rewards?.length ?? 0) > 0 && (
                                    <span className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-emerald-500 text-white text-[8px] font-black rounded-full flex items-center justify-center border border-white dark:border-gray-900">
                                      {action.rewards!.length}
                                    </span>
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setContextModalTarget({
                                      type: "action",
                                      title: `Contesto Azione: ${action.label}`,
                                      subtitle: `Mappe richieste e oggetti da portare — Livello ${activeLevel.level}`,
                                      actionId: action.id,
                                      maps: action.maps,
                                      carryItems: action.carryItems,
                                    })
                                  }
                                  className={cn(
                                    "w-7 h-7 rounded-full border transition-colors flex items-center justify-center cursor-pointer shadow-2xs",
                                    (action.maps?.length ?? 0) > 0 || (action.carryItems?.length ?? 0) > 0
                                      ? "bg-sky-600 text-white border-sky-600 hover:bg-sky-700"
                                      : "bg-sky-50/80 dark:bg-sky-950/40 text-sky-600 dark:text-sky-400 border-sky-200 dark:border-sky-800 hover:bg-sky-100 dark:hover:bg-sky-900/60",
                                  )}
                                  title="Mappe richieste e oggetti da portare"
                                >
                                  <MapPin size={12} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const translations: Record<string, string> = {};
                                    if (action.translations) {
                                      for (const [code, tr] of Object.entries(action.translations)) {
                                        if (tr.label) translations[code] = tr.label;
                                      }
                                    }
                                    setEditingAction({
                                      id: action.id,
                                      labelEn: action.label,
                                      translations,
                                    });
                                  }}
                                  className="w-7 h-7 rounded-full bg-blue-50/80 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800 hover:bg-blue-100 dark:hover:bg-blue-900/60 transition-colors flex items-center justify-center cursor-pointer shadow-2xs"
                                  title="Modifica azione"
                                >
                                  <Pencil size={12} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveAction(action.id)}
                                  className="w-7 h-7 rounded-full bg-red-50/80 dark:bg-red-950/40 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800 hover:bg-red-100 dark:hover:bg-red-900/60 transition-colors flex items-center justify-center cursor-pointer shadow-2xs"
                                  title="Rimuovi azione"
                                >
                                  <Trash2 size={12} />
                                </button>
                              </div>
                            </div>

                            <ActionContextChips maps={action.maps} carryItems={action.carryItems} />

                            {/* Rewards Preview Badges */}
                            {action.rewards && action.rewards.length > 0 && (
                              <div className="flex items-center gap-1 flex-wrap pt-1 border-t border-gray-100 dark:border-gray-800/80">
                                <span className="text-[10px] font-bold text-violet-600 dark:text-violet-400 flex items-center gap-0.5">
                                  <Gift size={10} /> Ricompense:
                                </span>
                                {action.rewards.map((r, rIdx) => (
                                  <RewardBadge key={rIdx} reward={r} size="xs" />
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* 3. Tiered Actions (Timeline / Multi-Step) */}
                <div className="space-y-3 pt-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider flex items-center gap-1.5">
                      <Milestone size={14} className="text-amber-500" />
                      Obiettivi a Scaglioni / Timeline (
                      {activeLevel.tieredActions?.length || 0})
                    </h3>
                    {!isAddingTieredAction && (
                      <button
                        type="button"
                        onClick={handleStartAddTieredAction}
                        className="flex items-center gap-1 px-3 py-1.5 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 text-amber-700 dark:text-amber-300 text-xs font-bold rounded-xl transition-colors cursor-pointer"
                      >
                        <Plus size={13} />
                        <span>Aggiungi Obiettivo a Scaglioni</span>
                      </button>
                    )}
                  </div>

                  {/* Inline Add Tiered Action Form */}
                  {isAddingTieredAction && (
                    <div className="p-3.5 bg-amber-50/50 dark:bg-amber-950/30 border border-amber-400 dark:border-amber-600 rounded-2xl space-y-3 shadow-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                          <Plus size={13} />
                          Nuovo Obiettivo a Scaglioni (Multi-Step Timeline)
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={handleSaveNewTieredAction}
                            disabled={!newTieredEn.trim()}
                            className="px-2.5 py-1 rounded-lg bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-50 text-xs font-bold transition-colors flex items-center gap-1 cursor-pointer shadow-2xs"
                            title="Aggiungi"
                          >
                            <Check size={13} />
                            <span>Aggiungi</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setIsAddingTieredAction(false);
                              setNewTieredEn("");
                              setNewTieredIt("");
                              setNewTieredSteps([]);
                            }}
                            className="w-7 h-7 rounded-lg bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors flex items-center justify-center cursor-pointer"
                            title="Annulla"
                          >
                            <X size={13} />
                          </button>
                        </div>
                      </div>

                      {/* Pillole lingua per l'obiettivo a scaglioni */}
                      <div className="flex items-center gap-1 overflow-x-auto pb-1">
                        {LIST_TRANSLATION_LANGUAGES.map((lang) => {
                          const isSelected = tieredActionTransLang === lang.code;
                          const hasTranslation = Boolean(newTieredTranslations[lang.code]?.trim() || (lang.code === 'it' && newTieredIt.trim()));
                          return (
                            <button
                              key={lang.code}
                              type="button"
                              onClick={() => setTieredActionTransLang(lang.code)}
                              className={cn(
                                'inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold transition-all shrink-0 cursor-pointer',
                                isSelected
                                  ? 'bg-amber-600 text-white shadow-2xs'
                                  : 'bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300',
                              )}
                            >
                              <span>{lang.flag}</span>
                              <span className="uppercase">{lang.code}</span>
                              {hasTranslation && (
                                <span
                                  className={cn('w-1.5 h-1.5 rounded-full', isSelected ? 'bg-white' : 'bg-emerald-500')}
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {/* Main Action Labels */}
                      <div className="grid grid-cols-1 gap-2">
                        <div>
                          <label className="text-[10px] font-bold text-gray-600 dark:text-gray-400 block mb-0.5">
                            Nome Obiettivo EN (Default)
                          </label>
                          <input
                            type="text"
                            autoFocus
                            value={newTieredEn}
                            onChange={(e) => setNewTieredEn(e.target.value)}
                            className="w-full px-2.5 py-1.5 bg-white dark:bg-gray-800 border border-amber-300 dark:border-amber-700 rounded-xl text-xs text-gray-800 dark:text-gray-100 font-medium focus:outline-hidden focus:ring-2 focus:ring-amber-500"
                            placeholder="es. Damage Challenge"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-gray-600 dark:text-gray-400 flex items-center gap-1 mb-0.5">
                            <Languages size={11} className="text-amber-500" />
                            Traduzione ({tieredActionTransLang.toUpperCase()})
                          </label>
                          <input
                            type="text"
                            value={
                              tieredActionTransLang === 'it'
                                ? (newTieredTranslations.it ?? newTieredIt)
                                : (newTieredTranslations[tieredActionTransLang] || '')
                            }
                            onChange={(e) => {
                              const val = e.target.value;
                              if (tieredActionTransLang === 'it') setNewTieredIt(val);
                              setNewTieredTranslations((prev) => ({
                                ...prev,
                                [tieredActionTransLang]: val,
                              }));
                            }}
                            className="w-full px-2.5 py-1.5 bg-white dark:bg-gray-800 border border-amber-300 dark:border-amber-700 rounded-xl text-xs text-gray-800 dark:text-gray-100 font-medium focus:outline-hidden focus:ring-2 focus:ring-amber-500"
                            placeholder={newTieredEn ? `Traduzione di "${newTieredEn}" in ${tieredActionTransLang.toUpperCase()}` : `es. Traduzione in ${tieredActionTransLang.toUpperCase()}`}
                          />
                        </div>
                      </div>

                      {/* Steps Configuration */}
                      <div className="space-y-2 pt-1">
                        <div className="flex items-center justify-between">
                          <label className="text-[10px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                            Scaglioni / Step ({newTieredSteps.length})
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              setNewTieredSteps((prev) => [
                                ...prev,
                                {
                                  id: generateUUID(),
                                  labelEn: `Tier ${prev.length + 1}`,
                                  labelIt: `Fase ${prev.length + 1}`,
                                },
                              ])
                            }
                            className="text-[10px] font-bold text-amber-700 dark:text-amber-300 hover:underline flex items-center gap-0.5 cursor-pointer"
                          >
                            <Plus size={11} />
                            Aggiungi Scaglione
                          </button>
                        </div>

                        <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                          {newTieredSteps.map((step, sIdx) => (
                            <div
                              key={step.id || sIdx}
                              className="p-2 bg-white dark:bg-gray-800 border border-amber-200 dark:border-amber-800/80 rounded-xl flex items-center gap-2"
                            >
                              <span className="w-5 h-5 rounded-full bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300 text-[10px] font-bold flex items-center justify-center shrink-0">
                                {sIdx + 1}
                              </span>
                              <div className="grid grid-cols-2 gap-2 flex-1">
                                <input
                                  type="text"
                                  value={step.labelEn}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setNewTieredSteps((prev) =>
                                      prev.map((s, i) =>
                                        i === sIdx ? { ...s, labelEn: val } : s,
                                      ),
                                    );
                                  }}
                                  placeholder="Soglia EN (es. 5,000)"
                                  className="w-full px-2 py-1 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-xs"
                                />
                                <input
                                  type="text"
                                  value={step.labelIt}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setNewTieredSteps((prev) =>
                                      prev.map((s, i) =>
                                        i === sIdx ? { ...s, labelIt: val } : s,
                                      ),
                                    );
                                  }}
                                  placeholder="Soglia IT (es. 5.000)"
                                  className="w-full px-2 py-1 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-xs"
                                />
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  setContextModalTarget({
                                    type: "newTieredStep",
                                    title: `Contesto Scaglione ${sIdx + 1}`,
                                    subtitle: `Scaglione: ${step.labelEn || `Tier ${sIdx + 1}`}`,
                                    stepIndex: sIdx,
                                    maps: step.maps,
                                    carryItems: step.carryItems,
                                  })
                                }
                                className={cn(
                                  "w-6 h-6 rounded-lg border flex items-center justify-center cursor-pointer shrink-0 transition-colors",
                                  (step.maps?.length ?? 0) > 0 || (step.carryItems?.length ?? 0) > 0
                                    ? "bg-sky-600 text-white border-sky-600 hover:bg-sky-700"
                                    : "bg-sky-50 dark:bg-sky-950/40 text-sky-600 dark:text-sky-400 border-sky-200 dark:border-sky-800 hover:bg-sky-100",
                                )}
                                title="Mappe richieste e oggetti da portare"
                              >
                                <MapPin size={11} />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setRewardModalTarget({
                                    type: "newTieredStep",
                                    title: `Ricompense Scaglione ${sIdx + 1}`,
                                    subtitle: `Scaglione: ${step.labelEn || `Tier ${sIdx + 1}`}`,
                                    stepIndex: sIdx,
                                    rewards: step.rewards || [],
                                  });
                                }}
                                className={cn(
                                  "w-6 h-6 rounded-lg border flex items-center justify-center cursor-pointer shrink-0 transition-colors relative",
                                  (step.rewards?.length ?? 0) > 0
                                    ? "bg-violet-600 text-white border-violet-600 hover:bg-violet-700"
                                    : "bg-violet-50 dark:bg-violet-950/40 text-violet-600 dark:text-violet-400 border-violet-200 dark:border-violet-800 hover:bg-violet-100",
                                )}
                                title="Gestisci ricompense scaglione"
                              >
                                <Gift size={11} />
                                {(step.rewards?.length ?? 0) > 0 && (
                                  <span className="absolute -top-1 -right-1 w-3 h-3 bg-emerald-500 text-white text-[7px] font-black rounded-full flex items-center justify-center">
                                    {step.rewards!.length}
                                  </span>
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setNewTieredSteps((prev) =>
                                    prev.filter((_, i) => i !== sIdx),
                                  )
                                }
                                disabled={newTieredSteps.length <= 1}
                                className="w-6 h-6 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-30 flex items-center justify-center cursor-pointer shrink-0"
                                title="Rimuovi scaglione"
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* List of Tiered Actions */}
                  {(!activeLevel.tieredActions ||
                    activeLevel.tieredActions.length === 0) &&
                  !isAddingTieredAction ? (
                    <div className="p-3 bg-gray-50 dark:bg-gray-800/40 rounded-2xl border border-dashed border-gray-200 dark:border-gray-800 text-center text-xs text-gray-400">
                      Nessun obiettivo a scaglioni per questo livello.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {activeLevel.tieredActions?.map((tieredAction) => {
                        const isEditing =
                          editingTieredAction?.id === tieredAction.id;
                        if (isEditing) {
                          return (
                            <div
                              key={tieredAction.id}
                              className="p-3.5 bg-amber-50/50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-700 rounded-2xl space-y-3 shadow-xs"
                            >
                              <div className="flex items-center justify-between">
                                <span className="text-[11px] font-bold text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                                  <Pencil size={12} />
                                  Modifica Obiettivo a Scaglioni
                                </span>
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={handleSaveEditedTieredAction}
                                    disabled={
                                      !editingTieredAction.labelEn.trim()
                                    }
                                    className="px-2.5 py-1 rounded-lg bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-50 text-xs font-bold transition-colors flex items-center gap-1 cursor-pointer shadow-2xs"
                                    title="Salva modifiche"
                                  >
                                    <Check size={13} />
                                    <span>Salva</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingTieredAction(null)}
                                    className="w-7 h-7 rounded-lg bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors flex items-center justify-center cursor-pointer"
                                    title="Annulla"
                                  >
                                    <X size={13} />
                                  </button>
                                </div>
                              </div>

                              {/* Pillole lingua per la modifica dell'obiettivo a scaglioni */}
                              <div className="flex items-center gap-1 overflow-x-auto pb-1">
                                {LIST_TRANSLATION_LANGUAGES.map((lang) => {
                                  const isSelected = tieredActionTransLang === lang.code;
                                  const hasTranslation = Boolean(editingTieredAction.translations[lang.code]?.trim() || (lang.code === 'it' && editingTieredAction.labelIt?.trim()));
                                  return (
                                    <button
                                      key={lang.code}
                                      type="button"
                                      onClick={() => setTieredActionTransLang(lang.code)}
                                      className={cn(
                                        'inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold transition-all shrink-0 cursor-pointer',
                                        isSelected
                                          ? 'bg-amber-600 text-white shadow-2xs'
                                          : 'bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300',
                                      )}
                                    >
                                      <span>{lang.flag}</span>
                                      <span className="uppercase">{lang.code}</span>
                                      {hasTranslation && (
                                        <span
                                          className={cn('w-1.5 h-1.5 rounded-full', isSelected ? 'bg-white' : 'bg-emerald-500')}
                                        />
                                      )}
                                    </button>
                                  );
                                })}
                              </div>

                              <div className="grid grid-cols-1 gap-2">
                                <div>
                                  <label className="text-[10px] font-bold text-gray-600 dark:text-gray-400 block mb-0.5">
                                    Nome Obiettivo EN (Default)
                                  </label>
                                  <input
                                    type="text"
                                    autoFocus
                                    value={editingTieredAction.labelEn}
                                    onChange={(e) =>
                                      setEditingTieredAction({
                                        ...editingTieredAction,
                                        labelEn: e.target.value,
                                      })
                                    }
                                    className="w-full px-2.5 py-1.5 bg-white dark:bg-gray-800 border border-amber-300 dark:border-amber-700 rounded-xl text-xs text-gray-800 dark:text-gray-100 font-medium focus:outline-hidden focus:ring-2 focus:ring-amber-500"
                                  />
                                </div>
                                <div>
                                  <label className="text-[10px] font-bold text-gray-600 dark:text-gray-400 flex items-center gap-1 mb-0.5">
                                    <Languages
                                      size={11}
                                      className="text-amber-500"
                                    />
                                    Traduzione ({tieredActionTransLang.toUpperCase()})
                                  </label>
                                  <input
                                    type="text"
                                    value={
                                      tieredActionTransLang === 'it'
                                        ? (editingTieredAction.translations.it ?? editingTieredAction.labelIt ?? '')
                                        : (editingTieredAction.translations[tieredActionTransLang] || '')
                                    }
                                    placeholder={editingTieredAction.labelEn}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setEditingTieredAction({
                                        ...editingTieredAction,
                                        ...(tieredActionTransLang === 'it' ? { labelIt: val } : {}),
                                        translations: {
                                          ...editingTieredAction.translations,
                                          [tieredActionTransLang]: val,
                                        },
                                      });
                                    }}
                                    className="w-full px-2.5 py-1.5 bg-white dark:bg-gray-800 border border-amber-300 dark:border-amber-700 rounded-xl text-xs text-gray-800 dark:text-gray-100 font-medium focus:outline-hidden focus:ring-2 focus:ring-amber-500"
                                  />
                                </div>
                              </div>

                              {/* Steps Edit */}
                              <div className="space-y-2 pt-1">
                                <div className="flex items-center justify-between">
                                  <label className="text-[10px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                                    Scaglioni / Step (
                                    {editingTieredAction.steps.length})
                                  </label>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setEditingTieredAction((prev) =>
                                        prev
                                          ? {
                                              ...prev,
                                              steps: [
                                                ...prev.steps,
                                                {
                                                  id: generateUUID(),
                                                  labelEn: `Tier ${prev.steps.length + 1}`,
                                                  labelIt: `Fase ${prev.steps.length + 1}`,
                                                },
                                              ],
                                            }
                                          : null,
                                      )
                                    }
                                    className="text-[10px] font-bold text-amber-700 dark:text-amber-300 hover:underline flex items-center gap-0.5 cursor-pointer"
                                  >
                                    <Plus size={11} />
                                    Aggiungi Scaglione
                                  </button>
                                </div>

                                <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                                  {editingTieredAction.steps.map(
                                    (step, sIdx) => (
                                      <div
                                        key={step.id || sIdx}
                                        className="p-2 bg-white dark:bg-gray-800 border border-amber-200 dark:border-amber-800/80 rounded-xl flex items-center gap-2"
                                      >
                                        <span className="w-5 h-5 rounded-full bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300 text-[10px] font-bold flex items-center justify-center shrink-0">
                                          {sIdx + 1}
                                        </span>
                                        <div className="grid grid-cols-2 gap-2 flex-1">
                                          <input
                                            type="text"
                                            value={step.labelEn}
                                            onChange={(e) => {
                                              const val = e.target.value;
                                              setEditingTieredAction((prev) =>
                                                prev
                                                  ? {
                                                      ...prev,
                                                      steps: prev.steps.map(
                                                        (s, i) =>
                                                          i === sIdx
                                                            ? {
                                                                ...s,
                                                                labelEn: val,
                                                              }
                                                            : s,
                                                      ),
                                                    }
                                                  : null,
                                              );
                                            }}
                                            placeholder="Soglia EN"
                                            className="w-full px-2 py-1 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-xs"
                                          />
                                          <input
                                            type="text"
                                            value={step.labelIt}
                                            onChange={(e) => {
                                              const val = e.target.value;
                                              setEditingTieredAction((prev) =>
                                                prev
                                                  ? {
                                                      ...prev,
                                                      steps: prev.steps.map(
                                                        (s, i) =>
                                                          i === sIdx
                                                            ? {
                                                                ...s,
                                                                labelIt: val,
                                                              }
                                                            : s,
                                                      ),
                                                    }
                                                  : null,
                                              );
                                            }}
                                            placeholder="Soglia IT"
                                            className="w-full px-2 py-1 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-xs"
                                          />
                                        </div>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setContextModalTarget({
                                              type: "editingTieredStep",
                                              title: `Contesto Scaglione ${sIdx + 1}`,
                                              subtitle: `Scaglione: ${step.labelEn || `Tier ${sIdx + 1}`}`,
                                              stepIndex: sIdx,
                                              maps: step.maps,
                                              carryItems: step.carryItems,
                                            })
                                          }
                                          className={cn(
                                            "w-6 h-6 rounded-lg border flex items-center justify-center cursor-pointer shrink-0 transition-colors",
                                            (step.maps?.length ?? 0) > 0 || (step.carryItems?.length ?? 0) > 0
                                              ? "bg-sky-600 text-white border-sky-600 hover:bg-sky-700"
                                              : "bg-sky-50 dark:bg-sky-950/40 text-sky-600 dark:text-sky-400 border-sky-200 dark:border-sky-800 hover:bg-sky-100",
                                          )}
                                          title="Mappe richieste e oggetti da portare"
                                        >
                                          <MapPin size={11} />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setRewardModalTarget({
                                              type: "editingTieredStep",
                                              title: `Ricompense Scaglione ${sIdx + 1}`,
                                              subtitle: `Scaglione: ${step.labelEn || `Tier ${sIdx + 1}`}`,
                                              stepIndex: sIdx,
                                              rewards: step.rewards || [],
                                            });
                                          }}
                                          className={cn(
                                            "w-6 h-6 rounded-lg border flex items-center justify-center cursor-pointer shrink-0 transition-colors relative",
                                            (step.rewards?.length ?? 0) > 0
                                              ? "bg-violet-600 text-white border-violet-600 hover:bg-violet-700"
                                              : "bg-violet-50 dark:bg-violet-950/40 text-violet-600 dark:text-violet-400 border-violet-200 dark:border-violet-800 hover:bg-violet-100",
                                          )}
                                          title="Gestisci ricompense scaglione"
                                        >
                                          <Gift size={11} />
                                          {(step.rewards?.length ?? 0) > 0 && (
                                            <span className="absolute -top-1 -right-1 w-3 h-3 bg-emerald-500 text-white text-[7px] font-black rounded-full flex items-center justify-center">
                                              {step.rewards!.length}
                                            </span>
                                          )}
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setEditingTieredAction((prev) =>
                                              prev
                                                ? {
                                                    ...prev,
                                                    steps: prev.steps.filter(
                                                      (_, i) => i !== sIdx,
                                                    ),
                                                  }
                                                : null,
                                            )
                                          }
                                          disabled={
                                            editingTieredAction.steps.length <=
                                            1
                                          }
                                          className="w-6 h-6 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-30 flex items-center justify-center cursor-pointer shrink-0"
                                          title="Rimuovi scaglione"
                                        >
                                          <Trash2 size={12} />
                                        </button>
                                      </div>
                                    ),
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        }

                        return (
                          <div
                            key={tieredAction.id}
                            className="p-3 bg-gray-50 dark:bg-gray-800/70 border border-gray-200 dark:border-gray-700 rounded-2xl space-y-2.5"
                          >
                            <div className="flex items-center justify-between gap-3">
                              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                <Milestone
                                  size={15}
                                  className="text-amber-500 shrink-0"
                                />
                                <div className="min-w-0 flex-1">
                                  <p className="text-xs font-bold text-gray-800 dark:text-gray-200 truncate">
                                    {getActionLabel(tieredAction, language)}
                                  </p>
                                  {tieredAction.translations && Object.keys(tieredAction.translations).length > 0 && (
                                    <div className="flex items-center gap-1 mt-0.5 flex-wrap">
                                      {Object.entries(tieredAction.translations).map(([langCode, tr]) =>
                                        tr.label ? (
                                          <span
                                            key={langCode}
                                            className="text-[9px] font-bold uppercase px-1 py-0.2 rounded bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300"
                                            title={tr.label}
                                          >
                                            {langCode}: {tr.label}
                                          </span>
                                        ) : null,
                                      )}
                                    </div>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <span className="text-[10px] font-mono text-gray-400">
                                  {tieredAction.id.slice(0, 8)}…
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const translations: Record<string, string> = {};
                                    if (tieredAction.translations) {
                                      for (const [code, tr] of Object.entries(tieredAction.translations)) {
                                        if (tr.label) translations[code] = tr.label;
                                      }
                                    }
                                    setEditingTieredAction({
                                      id: tieredAction.id,
                                      labelEn: tieredAction.label,
                                      translations,
                                      labelIt:
                                        tieredAction.translations?.it?.label ||
                                        "",
                                      steps: tieredAction.steps.map((s) => ({
                                        id: s.id,
                                        labelEn: s.label,
                                        labelIt:
                                          s.translations?.it?.label || "",
                                        rewards: s.rewards ? [...s.rewards] : undefined,
                                        maps: s.maps ? [...s.maps] : undefined,
                                        carryItems: s.carryItems ? s.carryItems.map((c) => ({ ...c })) : undefined,
                                      })),
                                    });
                                  }}
                                  className="w-7 h-7 rounded-full bg-amber-50/80 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-800 hover:bg-amber-100 dark:hover:bg-amber-900/60 transition-colors flex items-center justify-center cursor-pointer shadow-2xs"
                                  title="Modifica obiettivo a scaglioni"
                                >
                                  <Pencil size={12} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleRemoveTieredAction(tieredAction.id)
                                  }
                                  className="w-7 h-7 rounded-full bg-red-50/80 dark:bg-red-950/40 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800 hover:bg-red-100 dark:hover:bg-red-900/60 transition-colors flex items-center justify-center cursor-pointer shadow-2xs"
                                  title="Rimuovi obiettivo a scaglioni"
                                >
                                  <Trash2 size={12} />
                                </button>
                              </div>
                            </div>

                            {/* Live Timeline Preview */}
                            <div className="pt-1 border-t border-gray-200/60 dark:border-gray-700/60">
                              <TieredActionTimeline
                                tieredAction={tieredAction}
                                listId={selectedList.id}
                                levelNum={activeLevel.level}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                  </>
                )}

                {/* 4. Level Rewards */}
                <div className="space-y-3 pt-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider flex items-center gap-1.5">
                      <Gift size={14} className="text-emerald-500" />
                      Ricompense di Livello ({activeLevel.rewards?.length || 0})
                    </h3>
                    <button
                      type="button"
                      onClick={() =>
                        setRewardModalTarget({
                          type: "level",
                          title: `Ricompense Lvl ${activeLevel.level}`,
                          subtitle: selectedList.name,
                          rewards: activeLevel.rewards || [],
                        })
                      }
                      className="flex items-center gap-1 px-3 py-1.5 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 text-emerald-700 dark:text-emerald-300 text-xs font-bold rounded-xl transition-colors cursor-pointer"
                    >
                      <Pencil size={13} />
                      <span>Modifica Ricompense</span>
                    </button>
                  </div>

                  {(activeLevel.rewards?.length ?? 0) === 0 ? (
                    <div className="p-3 bg-gray-50 dark:bg-gray-800/40 rounded-2xl border border-dashed border-gray-200 dark:border-gray-800 text-center text-xs text-gray-400">
                      Nessuna ricompensa associata a questo livello.
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {activeLevel.rewards!.map((reward, rIndex) => (
                        <RewardBadge key={rIndex} reward={reward} size="md" />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
          {/* Expedition-Specific: Damage Challenge Configuration */}
          {selectedList.listType === "expedition" && (
            <DevDamageChallengeSection
              selectedList={selectedList}
              updateSelectedList={updateSelectedList}
            />
          )}
        </div>
      )}

      {/* Item Picker (Standard bottom sheet modal across the app) */}
      {isPickerOpen && (
        <ItemPicker
          context="dev_list"
          excludeIds={activeLevel?.requirementItemIds.map((r) => r.itemId)}
          onPick={(item) => {
            setIsPickerOpen(false);
            const existingReq = activeLevel?.requirementItemIds.find(
              (r) => r.itemId === item.id,
            );
            const initialQty =
              pendingPickerConfig?.initialQty ?? existingReq?.quantity ?? 0;
            const editIndex = pendingPickerConfig?.editIndex;
            setItemToConfigure({
              item,
              initialQty,
              editIndex,
            });
            setPendingPickerConfig(null);
          }}
          onClose={() => {
            setIsPickerOpen(false);
            setPendingPickerConfig(null);
          }}
        />
      )}

      {/* Item Quantity Modal (Shared with Custom Lists) */}
      {itemToConfigure !== null && (
        <ItemQuantityModal
          item={itemToConfigure.item}
          initialQuantity={itemToConfigure.initialQty}
          onChangeItem={(currentQty) => {
            setPendingPickerConfig({
              initialQty: currentQty,
              editIndex: itemToConfigure.editIndex,
            });
            setItemToConfigure(null);
            setIsPickerOpen(true);
          }}
          onConfirm={handleConfirmRequirementQuantity}
          onClose={() => {
            setItemToConfigure(null);
            setPendingPickerConfig(null);
          }}
        />
      )}

      {/* Confirm Delete Item Modal (Shared with Custom Lists) */}
      {itemToDelete !== null && (
        <ConfirmDeleteItemModal
          itemName={itemToDelete.name}
          itemId={itemToDelete.itemId}
          itemInfo={itemToDelete.info}
          levelNum={activeLevelNumber}
          onConfirm={handleConfirmRemoveRequirement}
          onClose={() => setItemToDelete(null)}
        />
      )}

      {/* Generic Action Confirm Modal */}
      {confirmModalConfig !== null && (
        <ConfirmActionModal
          title={confirmModalConfig.title}
          message={confirmModalConfig.message}
          description={confirmModalConfig.description}
          confirmText={confirmModalConfig.confirmText}
          cancelText={confirmModalConfig.cancelText}
          variant={confirmModalConfig.variant}
          onConfirm={confirmModalConfig.onConfirm}
          onClose={() => setConfirmModalConfig(null)}
        />
      )}

      {/* Granular Reward Editor Modal */}
      {rewardModalTarget !== null && (
        <DevRewardEditorModal
          isOpen={true}
          title={rewardModalTarget.title}
          subtitle={rewardModalTarget.subtitle}
          rewards={rewardModalTarget.rewards}
          tracks={rewardModalTarget.type === "level" && selectedList && isPass(selectedList) ? selectedList.tracks : undefined}
          onSave={handleSaveGranularRewards}
          onClose={() => setRewardModalTarget(null)}
        />
      )}

      {/* Mappe richieste e oggetti da portare */}
      {contextModalTarget !== null && (
        <DevActionContextModal
          title={contextModalTarget.title}
          subtitle={contextModalTarget.subtitle}
          maps={contextModalTarget.maps}
          carryItems={contextModalTarget.carryItems}
          onSave={handleSaveActionContext}
          onClose={() => setContextModalTarget(null)}
        />
      )}
    </DevStudioLayout>
  );
}
