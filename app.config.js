const IS_DEV = process.env.APP_VARIANT === "development";

export default {
  expo: {
    name: IS_DEV ? "chapi (Dev)" : "chapi",
    slug: "bestie-book-battle",
    version: "2.0.0",
    orientation: "portrait",
    icon: "./assets/images/app_icon.png",
    scheme: "bestie-book-battle",
    // "light" et non "automatic" : l'app n'a aucune variante sombre. Déclarer
    // "automatic" laissait iOS passer ses propres surfaces en sombre — alertes,
    // clavier, barre de navigation en verre des sheets — au-dessus d'un contenu
    // resté clair. Tant qu'un vrai thème sombre n'existe pas, mieux vaut
    // l'assumer que servir un entre-deux incohérent.
    userInterfaceStyle: "light",
    // Le vrai splash natif est réglé à la main dans ios/…/SplashScreen.storyboard
    // (fond rouge en dégradé seul = 1re image d'AnimatedSplash). Ceci n'en est
    // que l'approximation, au cas où on régénère le dossier ios.
    splash: {
      backgroundColor: "#a62f43",
    },
    ios: {
      bundleIdentifier: IS_DEV
        ? "com.leasantos.bestiebookbattle.dev"
        : "com.leasantos.bestiebookbattle",
      buildNumber: "1",
      supportsTablet: false,
      usesAppleSignIn: true,
      infoPlist: {
        ITSAppUsesNonExemptEncryption: false,
      },
      // Manifeste de confidentialité (#268) : ce que l'app collecte, lié au
      // compte, jamais pour du pistage ; doit rester d'accord avec la fiche
      // « Confidentialité » d'App Store Connect et chapi.leasantos.me/privacy
      privacyManifests: {
        NSPrivacyTracking: false,
        NSPrivacyAccessedAPITypes: [
          { NSPrivacyAccessedAPIType: "NSPrivacyAccessedAPICategoryUserDefaults", NSPrivacyAccessedAPITypeReasons: ["CA92.1"] },
          { NSPrivacyAccessedAPIType: "NSPrivacyAccessedAPICategoryFileTimestamp", NSPrivacyAccessedAPITypeReasons: ["C617.1", "0A2A.1", "3B52.1"] },
          { NSPrivacyAccessedAPIType: "NSPrivacyAccessedAPICategorySystemBootTime", NSPrivacyAccessedAPITypeReasons: ["35F9.1"] },
          { NSPrivacyAccessedAPIType: "NSPrivacyAccessedAPICategoryDiskSpace", NSPrivacyAccessedAPITypeReasons: ["E174.1", "85F4.1"] },
        ],
        NSPrivacyCollectedDataTypes: [
          {
            // connexion par email
            NSPrivacyCollectedDataType: "NSPrivacyCollectedDataTypeEmailAddress",
            NSPrivacyCollectedDataTypeLinked: true,
            NSPrivacyCollectedDataTypeTracking: false,
            NSPrivacyCollectedDataTypePurposes: ["NSPrivacyCollectedDataTypePurposeAppFunctionality"],
          },
          {
            // prénom
            NSPrivacyCollectedDataType: "NSPrivacyCollectedDataTypeName",
            NSPrivacyCollectedDataTypeLinked: true,
            NSPrivacyCollectedDataTypeTracking: false,
            NSPrivacyCollectedDataTypePurposes: ["NSPrivacyCollectedDataTypePurposeAppFunctionality"],
          },
          {
            // identifiant de compte
            NSPrivacyCollectedDataType: "NSPrivacyCollectedDataTypeUserID",
            NSPrivacyCollectedDataTypeLinked: true,
            NSPrivacyCollectedDataTypeTracking: false,
            NSPrivacyCollectedDataTypePurposes: ["NSPrivacyCollectedDataTypePurposeAppFunctionality"],
          },
          {
            // photo de profil, couvertures
            NSPrivacyCollectedDataType: "NSPrivacyCollectedDataTypePhotosorVideos",
            NSPrivacyCollectedDataTypeLinked: true,
            NSPrivacyCollectedDataTypeTracking: false,
            NSPrivacyCollectedDataTypePurposes: ["NSPrivacyCollectedDataTypePurposeAppFunctionality"],
          },
          {
            // notes vocales
            NSPrivacyCollectedDataType: "NSPrivacyCollectedDataTypeAudioData",
            NSPrivacyCollectedDataTypeLinked: true,
            NSPrivacyCollectedDataTypeTracking: false,
            NSPrivacyCollectedDataTypePurposes: ["NSPrivacyCollectedDataTypePurposeAppFunctionality"],
          },
          {
            // notes, lectures, progression
            NSPrivacyCollectedDataType: "NSPrivacyCollectedDataTypeOtherUserContent",
            NSPrivacyCollectedDataTypeLinked: true,
            NSPrivacyCollectedDataTypeTracking: false,
            NSPrivacyCollectedDataTypePurposes: ["NSPrivacyCollectedDataTypePurposeAppFunctionality"],
          },
        ],
      },
    },
    plugins: [
      "expo-router",
      [
        "expo-font",
        {
          fonts: [
            "./assets/fonts/SpaceMono-Regular.ttf",
            "./assets/fonts/FrauncesSoft_400Regular.ttf",
            "./assets/fonts/FrauncesSoft_600SemiBold.ttf",
            "./assets/fonts/FrauncesSoft_700Bold.ttf",
            "./assets/fonts/FrauncesSoftDisplay_600SemiBold.ttf",
            "./node_modules/@expo-google-fonts/nunito/400Regular/Nunito_400Regular.ttf",
            "./node_modules/@expo-google-fonts/nunito/500Medium/Nunito_500Medium.ttf",
            "./node_modules/@expo-google-fonts/nunito/600SemiBold/Nunito_600SemiBold.ttf",
            "./node_modules/@expo-google-fonts/nunito/700Bold/Nunito_700Bold.ttf",
            "./node_modules/@expo-google-fonts/nunito/800ExtraBold/Nunito_800ExtraBold.ttf",
          ],
        },
      ],
      "expo-web-browser",
      "expo-apple-authentication",
      "expo-notifications",
      [
        "expo-image-picker",
        {
          photosPermission:
            "chapi a besoin d'accéder à tes photos pour ta photo de profil et les couvertures de livres.",
          cameraPermission:
            "chapi a besoin d'accéder à ton appareil photo pour scanner le code-barres d'un livre, photographier une couverture ou un passage à citer.",
        },
      ],
      [
        "expo-camera",
        {
          cameraPermission:
            "chapi a besoin d'accéder à ton appareil photo pour scanner le code-barres d'un livre, photographier une couverture ou un passage à citer.",
          microphonePermission: false,
        },
      ],
      "@react-native-community/datetimepicker",
      "expo-image",
      [
        "expo-audio",
        {
          microphonePermission:
            "chapi a besoin du micro pour enregistrer tes notes vocales.",
        },
      ],
    ],
    updates: {
      url: "https://u.expo.dev/47b87edb-68d3-47d9-8b2b-a46859cc2ea1",
    },
    runtimeVersion: "1.0.0",
    experiments: {
      typedRoutes: true,
    },
    extra: {
      router: {},
      eas: {
        projectId: "47b87edb-68d3-47d9-8b2b-a46859cc2ea1",
      },
    },
    android: {
      permissions: ["android.permission.RECORD_AUDIO"],
      package: IS_DEV
        ? "com.leasantos.bestiebookbattle.dev"
        : "com.leasantos.bestiebookbattle",
    },
  },
};
