export type AuthStackParamList = {
  Login: undefined;
};

export type MainStackParamList = {
  Dashboard: undefined;
  GroceryLists: undefined;
  GroceryListDetail: { listId: string };
  Reminders: undefined;
  Maintenance: undefined;
  Calendar: undefined;
  Planning: undefined;
  PlanningTasks: { title: string; checklistId?: string; assignedTo?: string };
  PlanningBoards: undefined;
  PlanningBoard: { boardId: string; title: string };
  PlanningHistory: undefined;
  PlanningMilestones: undefined;
};
