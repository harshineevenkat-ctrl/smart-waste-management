import { CollectionTask, CollectionStatus, AlertSeverity } from '@/types';

const INITIAL_TASKS: CollectionTask[] = [
  {
    id: 'task-001',
    bin_id: 'bin-003-auditorium',
    priority: 'high',
    status: 'pending',
    assigned_to: null,
    created_at: new Date(Date.now() - 1000 * 60 * 15).toISOString(),
    completed_at: null,
    updated_at: new Date().toISOString(),
  },
  {
    id: 'task-002',
    bin_id: 'bin-002-recyclable',
    priority: 'medium',
    status: 'assigned',
    assigned_to: 'Sanitation Truck #2 (Ramesh K.)',
    created_at: new Date(Date.now() - 1000 * 60 * 45).toISOString(),
    completed_at: null,
    updated_at: new Date().toISOString(),
  },
  {
    id: 'task-003',
    bin_id: 'bin-001-organic',
    priority: 'low',
    status: 'collected',
    assigned_to: 'Eco Van #1 (Suresh P.)',
    created_at: new Date(Date.now() - 86400000).toISOString(),
    completed_at: new Date(Date.now() - 1000 * 60 * 180).toISOString(),
    updated_at: new Date().toISOString(),
  },
];

class CollectionRepository {
  private tasks: CollectionTask[] = [...INITIAL_TASKS];

  public getAllTasks(): CollectionTask[] {
    return [...this.tasks];
  }

  public getTaskById(id: string): CollectionTask | undefined {
    return this.tasks.find((t) => t.id === id);
  }

  public createTask(params: {
    bin_id: string;
    priority?: AlertSeverity;
    assigned_to?: string | null;
  }): CollectionTask {
    const newTask: CollectionTask = {
      id: `task-${Date.now().toString().slice(-5)}`,
      bin_id: params.bin_id,
      priority: params.priority || 'medium',
      status: 'pending',
      assigned_to: params.assigned_to || null,
      created_at: new Date().toISOString(),
      completed_at: null,
      updated_at: new Date().toISOString(),
    };

    this.tasks.unshift(newTask);
    return newTask;
  }

  public updateTaskStatus(
    taskId: string,
    status: CollectionStatus,
    assignedTo?: string | null
  ): CollectionTask {
    const index = this.tasks.findIndex((t) => t.id === taskId);
    if (index === -1) {
      throw new Error(`Task ${taskId} not found`);
    }

    const completedAt = status === 'collected' ? new Date().toISOString() : this.tasks[index].completed_at;

    this.tasks[index] = {
      ...this.tasks[index],
      status,
      assigned_to: assignedTo !== undefined ? assignedTo : this.tasks[index].assigned_to,
      completed_at: completedAt,
      updated_at: new Date().toISOString(),
    };

    return this.tasks[index];
  }
}

export const collectionService = new CollectionRepository();
