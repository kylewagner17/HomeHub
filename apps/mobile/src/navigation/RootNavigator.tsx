import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useAuth } from '../features/auth/AuthContext';
import { LoginScreen } from '../features/auth/screens/LoginScreen';
import { RegisterScreen } from '../features/auth/screens/RegisterScreen';
import { DashboardScreen } from '../features/dashboard/DashboardScreen';
import { GroceryListDetailScreen } from '../features/groceries/GroceryListDetailScreen';
import { GroceryListsScreen } from '../features/groceries/GroceryListsScreen';
import { CalendarScreen } from '../features/calendar/CalendarScreen';
import { MaintenanceScreen } from '../features/maintenance/MaintenanceScreen';
import { PlanningScreen } from '../features/planning/PlanningScreen';
import { PlanningTasksScreen } from '../features/planning/PlanningTasksScreen';
import { RemindersScreen } from '../features/reminders/RemindersScreen';
import { OnboardingScreen } from '../features/families/screens/OnboardingScreen';
import type { AuthStackParamList, MainStackParamList } from './types';

const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const MainStack = createNativeStackNavigator<MainStackParamList>();

type FamilyMembership = NonNullable<
  ReturnType<typeof useAuth>['user']
>['memberships'][number];

function MainApp({ membership, userId }: { membership: FamilyMembership; userId: string }) {
  return (
    <MainStack.Navigator screenOptions={{ headerShown: false }}>
      <MainStack.Screen name="Dashboard">
        {({ navigation }) => (
          <DashboardScreen
            membership={membership}
            onOpenGroceries={() => navigation.navigate('GroceryLists')}
            onOpenReminders={() => navigation.navigate('Reminders')}
            onOpenMaintenance={() => navigation.navigate('Maintenance')}
            onOpenCalendar={() => navigation.navigate('Calendar')}
            onOpenPlanning={() => navigation.navigate('Planning')}
            onOpenMyTasks={() =>
              navigation.navigate('PlanningTasks', {
                title: 'My tasks',
                assignedTo: userId,
              })
            }
          />
        )}
      </MainStack.Screen>
      <MainStack.Screen name="GroceryLists">
        {({ navigation }) => (
          <GroceryListsScreen
            membership={membership}
            onBack={() => navigation.goBack()}
            onOpenList={listId => navigation.navigate('GroceryListDetail', { listId })}
          />
        )}
      </MainStack.Screen>
      <MainStack.Screen name="GroceryListDetail">
        {({ navigation, route }) => (
          <GroceryListDetailScreen
            membership={membership}
            listId={route.params.listId}
            onBack={() => navigation.goBack()}
          />
        )}
      </MainStack.Screen>
      <MainStack.Screen name="Reminders">
        {({ navigation }) => (
          <RemindersScreen membership={membership} onBack={() => navigation.goBack()} />
        )}
      </MainStack.Screen>
      <MainStack.Screen name="Maintenance">
        {({ navigation }) => (
          <MaintenanceScreen membership={membership} onBack={() => navigation.goBack()} />
        )}
      </MainStack.Screen>
      <MainStack.Screen name="Calendar">
        {({ navigation }) => (
          <CalendarScreen membership={membership} onBack={() => navigation.goBack()} />
        )}
      </MainStack.Screen>
      <MainStack.Screen name="Planning">
        {({ navigation }) => (
          <PlanningScreen
            membership={membership}
            onBack={() => navigation.goBack()}
            onOpenChecklist={checklist =>
              navigation.navigate('PlanningTasks', {
                title: checklist.title,
                checklistId: checklist.id,
              })
            }
            onOpenMyTasks={() =>
              navigation.navigate('PlanningTasks', {
                title: 'My tasks',
                assignedTo: userId,
              })
            }
          />
        )}
      </MainStack.Screen>
      <MainStack.Screen name="PlanningTasks">
        {({ navigation, route }) => (
          <PlanningTasksScreen
            membership={membership}
            checklistId={route.params.checklistId ?? null}
            title={route.params.title}
            assignedToFilter={route.params.assignedTo ?? null}
            onBack={() => navigation.goBack()}
          />
        )}
      </MainStack.Screen>
    </MainStack.Navigator>
  );
}

export function RootNavigator() {
  const { user, loading } = useAuth();
  const [showRegister, setShowRegister] = useState(false);

  if (loading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  const membership = user?.memberships[0];

  return (
    <NavigationContainer>
      {!user ? (
        <AuthStack.Navigator screenOptions={{ headerShown: false }}>
          <AuthStack.Screen name="Login">
            {() =>
              showRegister ? (
                <RegisterScreen onBack={() => setShowRegister(false)} />
              ) : (
                <LoginScreen onRegister={() => setShowRegister(true)} />
              )
            }
          </AuthStack.Screen>
        </AuthStack.Navigator>
      ) : !membership ? (
        <OnboardingScreen />
      ) : (
        <MainApp membership={membership} userId={user.id} />
      )}
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, justifyContent: 'center' },
});
