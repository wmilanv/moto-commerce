import React from 'react';
import { Tabs } from 'expo-router';

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: '#080A0D' },
        headerTitleStyle: { color: '#F8FAFC', fontWeight: '700' },
        headerShadowVisible: false,
        tabBarStyle: {
          backgroundColor: '#0E1218',
          borderTopColor: 'rgba(255,255,255,0.1)',
          borderTopWidth: 1,
        },
        tabBarActiveTintColor: '#C8F135',
        tabBarInactiveTintColor: '#8B95A5',
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '700',
        },
      }}
    >
      <Tabs.Screen
        name="garage"
        options={{
          title: 'Mi Garaje',
          tabBarLabel: 'Garaje',
        }}
      />
      <Tabs.Screen
        name="catalog"
        options={{
          title: 'Catálogo',
          tabBarLabel: 'Catálogo',
        }}
      />
      <Tabs.Screen
        name="scanner"
        options={{
          title: 'Escáner OEM',
          tabBarLabel: 'Escáner',
        }}
      />
      <Tabs.Screen
        name="account"
        options={{
          title: 'Mi Cuenta',
          tabBarLabel: 'Cuenta',
        }}
      />
    </Tabs>
  );
}
