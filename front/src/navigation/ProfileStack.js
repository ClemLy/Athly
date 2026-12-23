import React from 'react';
import { createStackNavigator } from '@react-navigation/stack';
import ProfileScreen      from '../screens/Profile/ProfileScreen';
import EditProfileScreen  from '../screens/Profile/EditProfileScreen';
import RankRoadmapScreen  from '../screens/Profile/RankRoadmapScreen';
import TrophyRoomScreen   from '../screens/Profile/TrophyRoomScreen';
import SettingsScreen     from '../screens/Profile/SettingsScreen';
import BlockedUsersScreen from '../screens/Profile/BlockedUsersScreen';
import InventoryScreen    from '../screens/Profile/InventoryScreen';
import InstallAppScreen   from '../screens/Profile/InstallAppScreen';
import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../constants/theme';
import { screenTransition } from './transitions';

const Stack = createStackNavigator();

const HEADER_BG = Colors.bgAbyss;

// Même bouton retour que les écrans à en-tête personnalisé (chevron dans un rond).
function BackChevron() {
  return (
    <View style={{
      width: 40, height: 40, borderRadius: 20, marginLeft: 8,
      alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.cardDeep,
    }}>
      <Ionicons name="chevron-back" size={22} color={Colors.textPrimary} />
    </View>
  );
}

export default function ProfileStack() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: {
          backgroundColor: HEADER_BG,
          shadowColor: 'transparent',   // iOS — remove bottom border shadow
          elevation: 0,                  // Android — remove elevation shadow
        },
        headerTintColor: Colors.textPrimary,
        headerTitleStyle: {
          fontWeight: '800',
          fontSize: 17,
          letterSpacing: 0.2,
          color: Colors.textPrimary,
        },
        headerBackTitleVisible: false,
        headerBackTitle: 'Retour',
        headerBackAccessibilityLabel: 'Retour',
        headerBackImage: () => <BackChevron />,
        headerShadowVisible: false,
        headerTitleAlign: 'center',
        cardStyle: { backgroundColor: HEADER_BG },
        ...screenTransition,
      }}
    >
      {/* ProfileMain gère son propre inset + fond — on cache le header natif */}
      <Stack.Screen
        name="ProfileMain"
        component={ProfileScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="EditProfile"
        component={EditProfileScreen}
        options={{ title: 'Modifier le profil' }}
      />
      <Stack.Screen
        name="RankRoadmap"
        component={RankRoadmapScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="TrophyRoom"
        component={TrophyRoomScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="Settings"
        component={SettingsScreen}
        options={{ title: 'Réglages' }}
      />
      <Stack.Screen
        name="BlockedUsers"
        component={BlockedUsersScreen}
        options={{ title: 'Comptes bloqués' }}
      />
      <Stack.Screen
        name="InstallApp"
        component={InstallAppScreen}
        options={{ title: 'Installer l\'application' }}
      />
      <Stack.Screen
        name="Inventory"
        component={InventoryScreen}
        options={{ headerShown: false }}
      />
    </Stack.Navigator>
  );
}
