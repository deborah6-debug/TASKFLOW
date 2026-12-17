"use client";

import { useEffect, useState, useMemo } from "react";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";
import {
  DndContext,
  DragEndEvent,
  DragOverEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  useSensor,
  useSensors,
  closestCorners,
} from "@dnd-kit/core";
import { arrayMove } from "@dnd-kit/sortable";
import { Plus, X, Search, Filter } from "lucide-react";
import TaskCard from "./TaskCard";
import Column from "./Column";

export type TaskStatus = "todo" | "in_progress" | "done";
export type TaskPriority = "low" | "medium" | "high";

export type Task = {
  id: string;
  project_id: string;
  user_id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  due_date: string | null;
  position: number;
  created_at: string;
};

const COLUMNS: { id: TaskStatus; title: string }[] = [
  { id: "todo", title: "To Do" },
  { id: "in_progress", title: "In Progress" },
  { id: "done", title: "Done" },
];

export default function KanbanBoard({
  projectId,
  userId,
}: {
  projectId: string;
  userId: string;
}) {
  const supabase = createClient();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTask, setActiveTask] = useState<Task | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);

  // Search & Filter states
  const [searchQuery, setSearchQuery] = useState("");
  const [priorityFilter, setPriorityFilter] = useState<"all" | TaskPriority>("all");

  // Form states
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("medium");
  const [dueDate, setDueDate] = useState("");
  const [status, setStatus] = useState<TaskStatus>("todo");
  const [saving, setSaving] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
  );

  useEffect(() => {
    fetchTasks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  const fetchTasks = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("tasks")
      .select("*")
      .eq("project_id", projectId)
      .order("position", { ascending: true });

    if (error) {
      toast.error("Failed to load tasks");
      console.error(error);
    } else {
      setTasks(data || []);
    }
    setLoading(false);
  };

  const openNewTaskModal = (defaultStatus: TaskStatus = "todo") => {
    setEditingTask(null);
    setTitle("");
    setDescription("");
    setPriority("medium");
    setDueDate("");
    setStatus(defaultStatus);
    setModalOpen(true);
  };

  const openEditModal = (task: Task) => {
    setEditingTask(task);
    setTitle(task.title);
    setDescription(task.description || "");
    setPriority(task.priority);
    setDueDate(task.due_date || "");
    setStatus(task.status);
    setModalOpen(true);
  };

  const handleSaveTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);

    if (editingTask) {
      const { error } = await supabase
        .from("tasks")
        .update({
          title: title.trim(),
          description: description.trim() || null,
          priority,
          due_date: dueDate || null,
          status,
        })
        .eq("id", editingTask.id);

      if (error) {
        toast.error(error.message);
        setSaving(false);
        return;
      }
      toast.success("Task updated");
    } else {
      const columnTasks = tasks.filter((t) => t.status === status);
      const maxPos = columnTasks.reduce(
        (max, t) => Math.max(max, t.position),
        -1
      );

      const { error } = await supabase.from("tasks").insert({
        project_id: projectId,
        user_id: userId,
        title: title.trim(),
        description: description.trim() || null,
        priority,
        due_date: dueDate || null,
        status,
        position: maxPos + 1,
      });

      if (error) {
        toast.error(error.message);
        setSaving(false);
        return;
      }
      toast.success("Task created");
    }

    setModalOpen(false);
    setSaving(false);
    fetchTasks();
  };

  const handleDeleteTask = async (taskId: string) => {
    if (!confirm("Delete this task?")) return;

    const { error } = await supabase.from("tasks").delete().eq("id", taskId);
    if (error) {
      toast.error("Failed to delete task");
      return;
    }
    toast.success("Task deleted");
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
  };

  // Filtered tasks
  const filteredTasks = useMemo(() => {
    return tasks.filter((task) => {
      const matchesSearch =
        task.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (task.description || "").toLowerCase().includes(searchQuery.toLowerCase());
      const matchesPriority =
        priorityFilter === "all" || task.priority === priorityFilter;
      return matchesSearch && matchesPriority;
    });
  }, [tasks, searchQuery, priorityFilter]);

  const tasksByStatus = useMemo(() => {
    const map: Record<TaskStatus, Task[]> = {
      todo: [],
      in_progress: [],
      done: [],
    };
    filteredTasks.forEach((t) => map[t.status].push(t));
    return map;
  }, [filteredTasks]);

  // Stats (based on all tasks, not just filtered)
  const stats = useMemo(() => {
    const total = tasks.length;
    const inProgress = tasks.filter((t) => t.status === "in_progress").length;
    const done = tasks.filter((t) => t.status === "done").length;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const overdue = tasks.filter(
      (t) =>
        t.status !== "done" &&
        t.due_date &&
        new Date(t.due_date + "T00:00:00") < today
    ).length;
    return { total, inProgress, done, overdue };
  }, [tasks]);

  const onDragStart = (event: DragStartEvent) => {
    const task = tasks.find((t) => t.id === event.active.id);
    setActiveTask(task || null);
  };

  const onDragOver = (event: DragOverEvent) => {
    const { active, over } = event;
    if (!over) return;

    const activeId = active.id as string;
    const overId = over.id as string;

    const activeTask = tasks.find((t) => t.id === activeId);
    if (!activeTask) return;

    const overColumn = COLUMNS.find((c) => c.id === overId);
    if (overColumn && activeTask.status !== overColumn.id) {
      setTasks((prev) =>
        prev.map((t) =>
          t.id === activeId ? { ...t, status: overColumn.id } : t
        )
      );
      return;
    }

    const overTask = tasks.find((t) => t.id === overId);
    if (overTask && activeTask.status !== overTask.status) {
      setTasks((prev) =>
        prev.map((t) =>
          t.id === activeId ? { ...t, status: overTask.status } : t
        )
      );
    }
  };

  const onDragEnd = async (event: DragEndEvent) => {
    setActiveTask(null);
    const { active, over } = event;
    if (!over) return;

    const activeId = active.id as string;
    const overId = over.id as string;

    const activeTask = tasks.find((t) => t.id === activeId);
    if (!activeTask) return;

    let updatedTasks = [...tasks];

    const overColumn = COLUMNS.find((c) => c.id === overId);
    if (overColumn) {
      updatedTasks = updatedTasks.map((t) =>
        t.id === activeId ? { ...t, status: overColumn.id } : t
      );
    } else {
      const overTask = tasks.find((t) => t.id === overId);
      if (overTask) {
        if (activeTask.status === overTask.status) {
          const columnTasks = updatedTasks
            .filter((t) => t.status === activeTask.status)
            .sort((a, b) => a.position - b.position);
          const oldIndex = columnTasks.findIndex((t) => t.id === activeId);
          const newIndex = columnTasks.findIndex((t) => t.id === overId);
          const reordered = arrayMove(columnTasks, oldIndex, newIndex);

          updatedTasks = updatedTasks.map((t) => {
            const idx = reordered.findIndex((r) => r.id === t.id);
            if (idx !== -1) return { ...t, position: idx };
            return t;
          });
        } else {
          updatedTasks = updatedTasks.map((t) =>
            t.id === activeId
              ? { ...t, status: overTask.status, position: overTask.position }
              : t
          );
        }
      }
    }

    setTasks(updatedTasks);

    const changedTask = updatedTasks.find((t) => t.id === activeId);
    if (changedTask) {
      await supabase
        .from("tasks")
        .update({
          status: changedTask.status,
          position: changedTask.position,
        })
        .eq("id", activeId);
    }

    const affectedStatuses = new Set([activeTask.status, changedTask?.status]);
    for (const st of affectedStatuses) {
      if (!st) continue;
      const colTasks = updatedTasks
        .filter((t) => t.status === st)
        .sort((a, b) => a.position - b.position);

      for (let i = 0; i < colTasks.length; i++) {
        if (colTasks[i].position !== i) {
          await supabase
            .from("tasks")
            .update({ position: i })
            .eq("id", colTasks[i].id);
        }
      }
    }
  };

  if (loading) {
    return (
      <div className="grid md:grid-cols-3 gap-6">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-96 bg-white/5 border border-white/10 rounded-2xl animate-pulse"
          />
        ))}
      </div>
    );
  }

  return (
    <>
      {/* Stats Bar */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        <div className="bg-white/5 border border-white/10 rounded-xl p-4">
          <p className="text-xs text-white/40">Total Tasks</p>
          <p className="text-2xl font-bold text-white mt-1">{stats.total}</p>
        </div>
        <div className="bg-white/5 border border-white/10 rounded-xl p-4">
          <p className="text-xs text-white/40">In Progress</p>
          <p className="text-2xl font-bold text-[#f59e0b] mt-1">
            {stats.inProgress}
          </p>
        </div>
        <div className="bg-white/5 border border-white/10 rounded-xl p-4">
          <p className="text-xs text-white/40">Completed</p>
          <p className="text-2xl font-bold text-green-400 mt-1">{stats.done}</p>
        </div>
        <div className="bg-white/5 border border-white/10 rounded-xl p-4">
          <p className="text-xs text-white/40">Overdue</p>
          <p className="text-2xl font-bold text-red-400 mt-1">
            {stats.overdue}
          </p>
        </div>
      </div>

      {/* Search, Filter & New Task Row */}
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-white/30 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search tasks..."
            className="w-full pl-9 pr-4 py-2.5 bg-white/5 border border-white/10 rounded-lg text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-[#f59e0b]"
          />
        </div>

        <div className="relative">
          <Filter className="w-4 h-4 text-white/30 absolute left-3 top-1/2 -translate-y-1/2" />
          <select
            value={priorityFilter}
            onChange={(e) =>
              setPriorityFilter(e.target.value as "all" | TaskPriority)
            }
            className="pl-9 pr-8 py-2.5 bg-white/5 border border-white/10 rounded-lg text-sm text-white focus:outline-none focus:border-[#f59e0b] appearance-none"
          >
            <option value="all" className="bg-[#111]">All Priorities</option>
            <option value="high" className="bg-[#111]">High</option>
            <option value="medium" className="bg-[#111]">Medium</option>
            <option value="low" className="bg-[#111]">Low</option>
          </select>
        </div>

        <button
          onClick={() => openNewTaskModal("todo")}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#f59e0b] text-black text-sm font-medium rounded-lg hover:bg-[#d97706] transition shrink-0"
        >
          <Plus className="w-4 h-4" />
          New Task
        </button>
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDragEnd={onDragEnd}
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {COLUMNS.map((col) => (
            <Column
              key={col.id}
              id={col.id}
              title={col.title}
              tasks={tasksByStatus[col.id]}
              onAddTask={() => openNewTaskModal(col.id)}
              onEditTask={openEditModal}
              onDeleteTask={handleDeleteTask}
            />
          ))}
        </div>

        <DragOverlay>
          {activeTask ? <TaskCard task={activeTask} isOverlay /> : null}
        </DragOverlay>
      </DndContext>

      {/* Task Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm px-4">
          <div className="w-full max-w-md bg-[#111] border border-white/10 rounded-2xl p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold">
                {editingTask ? "Edit Task" : "New Task"}
              </h2>
              <button
                onClick={() => setModalOpen(false)}
                className="text-white/40 hover:text-white transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveTask} className="space-y-4">
              <div>
                <label className="block text-sm text-white/60 mb-1">
                  Title
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  placeholder="Task title"
                  className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white placeholder:text-white/30 focus:outline-none focus:border-[#f59e0b]"
                />
              </div>

              <div>
                <label className="block text-sm text-white/60 mb-1">
                  Description (optional)
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                  placeholder="Details..."
                  className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white placeholder:text-white/30 focus:outline-none focus:border-[#f59e0b] resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-white/60 mb-1">
                    Priority
                  </label>
                  <select
                    value={priority}
                    onChange={(e) =>
                      setPriority(e.target.value as TaskPriority)
                    }
                    className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white focus:outline-none focus:border-[#f59e0b]"
                  >
                    <option value="low" className="bg-[#111]">Low</option>
                    <option value="medium" className="bg-[#111]">Medium</option>
                    <option value="high" className="bg-[#111]">High</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm text-white/60 mb-1">
                    Due Date
                  </label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white focus:outline-none focus:border-[#f59e0b]"
                  />
                </div>
              </div>

              {!editingTask && (
                <div>
                  <label className="block text-sm text-white/60 mb-1">
                    Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as TaskStatus)}
                    className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white focus:outline-none focus:border-[#f59e0b]"
                  >
                    <option value="todo" className="bg-[#111]">To Do</option>
                    <option value="in_progress" className="bg-[#111]">
                      In Progress
                    </option>
                    <option value="done" className="bg-[#111]">Done</option>
                  </select>
                </div>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm text-white/60 hover:text-white transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || !title.trim()}
                  className="px-4 py-2 text-sm bg-[#f59e0b] text-black font-medium rounded-lg hover:bg-[#d97706] transition disabled:opacity-50"
                >
                  {saving
                    ? "Saving..."
                    : editingTask
                    ? "Save Changes"
                    : "Create Task"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}