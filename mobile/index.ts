import { registerRootComponent } from 'expo';

// EXPO_PUBLIC_BENCH is set only while testing the scanner; a normal build leaves the bench out.
registerRootComponent(process.env.EXPO_PUBLIC_BENCH ? require('./src/dev/Bench').default : require('./App').default);
