import tailwindcss from '@tailwindcss/vite'
import type { UserConfig } from 'vite'
import { one } from 'one/vite'

export default {
  resolve: {
    alias: [
      {
        find: 'react-native-web',
        replacement: '@tamagui/react-native-web-lite',
      },
      {
        find: /^react-native$/,
        replacement: '@tamagui/react-native-web-lite',
      },
    ],
  },

  plugins: [
    one({
      web: {
        defaultRenderMode: 'ssr',
      },
    }),
    tailwindcss(),
  ],
} satisfies UserConfig
