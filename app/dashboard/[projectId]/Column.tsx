"use client";

import { useDroppable } from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { Plus } from "lucide-react";
import TaskCard from "./TaskCard";
import { Task, TaskStatus } from "./KanbanBoard";

export default function Column({
  id,
  title,
  tasks,
  onAddTask,
  onEditTask,
  onDeleteTask,
}: {
  id: TaskStatus;
  title: string;
  tasks: Task[];
  onAddTask: () => void;
  onEditTask: (task: Task) => void;
  onDeleteTask: (taskId: string) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id });

  const sortedTasks = [...tasks].sort((a, b) => a.position - b.position);

  return (
    <div
      ref={setNodeRef}
      className={`bg-white/5 border rounded-2xl p-4 min-h-[400px] transition-colors ${
        isOver ? "border-[#f59e0b]/50 bg-white/[0.07]" : "border-white/10"
      }`}
    >
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <h2 className="font-semibold text-white">{title}</h2>
          <span className="text-xs px-2 py-0.5 bg-white/10 rounded-full text-white/50">
            {tasks.length}
          </span>
        </div>
        <button
          onClick={onAddTask}
          className="p-1 text-white/40 hover:text-[#f59e0b] transition"
          aria-label={`Add task to ${title}`}
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      <SortableContext
        items={sortedTasks.map((t) => t.id)}
        strategy={verticalListSortingStrategy}
      >
        <div className="space-y-3">
          {sortedTasks.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              onEdit={() => onEditTask(task)}
              onDelete={() => onDeleteTask(task.id)}
            />
          ))}
          {sortedTasks.length === 0 && (
            <div className="text-center text-xs text-white/20 py-8 border border-dashed border-white/10 rounded-xl">
              Drop tasks here
            </div>
          )}
        </div>
      </SortableContext>
    </div>
  );
}