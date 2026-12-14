import React from 'react';
import { Tabs } from 'expo-router';

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: '#FFFFFF' },
        headerTitleStyle: { color: '#14171A', fontWeight: '700' },
        headerShadowVisible: false,
        tabBarStyle: {
          backgroundColor: '#FFFFFF',
          borderTopColor: '#E3DFD7',
          borderTopWidth: 1,
        },
        tabBarActiveTintColor: '#C85A17',
        tabBarInactiveTintColor: '#596068',
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: '600',
        },
      }}
    >
      <Tabs.Screen
        name="garage"
        options={{
          title: 'Mi Garaje',
          tabBarLabel: 'Mi Garaje',
        }}
      />
      <Tabs.Screen
        name="scanner"
        options={{
          title: 'Escáner OEM',
          tabBarLabel: 'Escáner',
        }}
      />
    </Tabs>
  );
}
