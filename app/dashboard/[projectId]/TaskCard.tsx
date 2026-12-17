"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Calendar, GripVertical, Pencil, Trash2 } from "lucide-react";
import { format, isPast, isToday } from "date-fns";
import { Task, TaskPriority } from "./KanbanBoard";

const priorityStyles: Record<TaskPriority, string> = {
  low: "bg-blue-500/10 text-blue-400 border-blue-500/20",
  medium: "bg-yellow-500/10 text-yellow-400 border-yellow-500/20",
  high: "bg-red-500/10 text-red-400 border-red-500/20",
};

export default function TaskCard({
  task,
  onEdit,
  onDelete,
  isOverlay = false,
}: {
  task: Task;
  onEdit?: () => void;
  onDelete?: () => void;
  isOverlay?: boolean;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: task.id, disabled: isOverlay });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const dueDateObj = task.due_date ? new Date(task.due_date + "T00:00:00") : null;
  const isOverdue =
    dueDateObj && isPast(dueDateObj) && !isToday(dueDateObj) && task.status !== "done";

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`group bg-[#151515] border border-white/10 rounded-xl p-4 transition-all ${
        isDragging ? "opacity-40" : "hover:border-[#f59e0b]/30"
      } ${isOverlay ? "shadow-2xl shadow-black/60 rotate-2 cursor-grabbing" : ""}`}
    >
      <div className="flex items-start gap-2">
        <button
          {...attributes}
          {...listeners}
          className="mt-0.5 text-white/20 hover:text-white/60 cursor-grab active:cursor-grabbing touch-none"
          aria-label="Drag task"
        >
          <GripVertical className="w-4 h-4" />
        </button>

        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-medium text-white break-words">
            {task.title}
          </h3>

          {task.description && (
            <p className="text-xs text-white/40 mt-1 line-clamp-2 break-words">
              {task.description}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2 mt-3">
            <span
              className={`text-[10px] px-2 py-0.5 rounded-full border uppercase tracking-wide ${priorityStyles[task.priority]}`}
            >
              {task.priority}
            </span>

            {dueDateObj && (
              <span
                className={`inline-flex items-center gap-1 text-[11px] ${
                  isOverdue ? "text-red-400" : "text-white/40"
                }`}
              >
                <Calendar className="w-3 h-3" />
                {format(dueDateObj, "MMM d")}
              </span>
            )}
          </div>
        </div>

        {!isOverlay && (
          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition">
            <button
              onClick={onEdit}
              className="p-1 text-white/30 hover:text-[#f59e0b] transition"
              aria-label="Edit task"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={onDelete}
              className="p-1 text-white/30 hover:text-red-400 transition"
              aria-label="Delete task"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}