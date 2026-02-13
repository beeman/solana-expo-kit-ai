import { StatusBar } from 'expo-status-bar'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ScrollView, Text, View, Pressable } from 'react-native'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { downloadModel, llama, removeModel } from '@react-native-ai/llama'
import { streamText } from 'ai'

const MODEL_ID = 'ggml-org/SmolLM3-3B-GGUF/SmolLM3-Q4_K_M.gguf'
const PROMPT = 'Explain quantum computing in simple terms'
const MODEL_LOAD_ERROR = 'failed to load model'

export default function App() {
  const { account, connect, disconnect } = useMobileWallet()
  const modelRef = useRef<ReturnType<typeof llama.languageModel> | null>(null)
  const [status, setStatus] = useState('Idle')
  const [output, setOutput] = useState('')
  const [downloadPercent, setDownloadPercent] = useState<number | null>(null)
  const [isRunning, setIsRunning] = useState(false)

  const unloadModel = useCallback(async () => {
    const model = modelRef.current
    if (!model) return

    try {
      await model.unload()
    } finally {
      modelRef.current = null
    }
  }, [])

  const runLlamaTest = useCallback(async () => {
    if (isRunning) return

    setIsRunning(true)
    setOutput('')
    setDownloadPercent(null)

    const runInferenceForPath = async (modelPath: string) => {
      setStatus('Preparing model...')
      const model = llama.languageModel(modelPath)
      modelRef.current = model
      await model.prepare()

      setStatus('Streaming output...')
      const { textStream } = streamText({
        model,
        prompt: PROMPT,
      })

      for await (const delta of textStream) {
        setOutput((prev) => prev + delta)
      }
    }

    try {
      setStatus('Downloading model...')
      const modelPath = await downloadModel(MODEL_ID, ({ percentage }) => {
        setDownloadPercent(percentage)
      })

      try {
        await runInferenceForPath(modelPath)
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        if (!message.toLowerCase().includes(MODEL_LOAD_ERROR)) {
          throw error
        }

        setStatus('Model file was interrupted. Re-downloading...')
        await unloadModel()
        await removeModel(MODEL_ID)
        setDownloadPercent(0)

        const retryPath = await downloadModel(MODEL_ID, ({ percentage }) => {
          setDownloadPercent(percentage)
        })

        await runInferenceForPath(retryPath)
      }

      setStatus('Done')
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      setStatus(`Error: ${message}`)
    } finally {
      await unloadModel()
      setIsRunning(false)
    }
  }, [isRunning, unloadModel])

  useEffect(() => {
    return () => {
      void unloadModel()
    }
  }, [unloadModel])

  return (
    <ScrollView className="flex-1 bg-white dark:bg-black" contentContainerClassName="items-center justify-center px-8 py-12">
      {/* Heading */}
      <Text className="text-4xl font-extrabold text-gray-800 dark:text-white mb-3 tracking-tight">🚀 Welcome</Text>

      {/* Subheading */}
      <Text className="text-xl dark:text-white text-gray-700 mb-8 text-center leading-relaxed">
        Build beautiful apps with <Text className="text-blue-500 font-semibold">Expo + Uniwind + @solana/kit 🔥</Text>
      </Text>

      <View className="mb-8 items-center">
        {account ? (
          <View className="items-center">
            <Text className="text-gray-600 dark:text-gray-400 mb-2">
              Connected: {account.address.toString().slice(0, 8)}...
            </Text>
            <Pressable onPress={disconnect} className="bg-red-500 px-6 py-3 rounded-xl active:bg-red-600">
              <Text className="text-white font-bold">Disconnect Wallet</Text>
            </Pressable>
          </View>
        ) : (
          <Pressable onPress={connect} className="bg-blue-600 px-6 py-3 rounded-xl active:bg-blue-700">
            <Text className="text-white font-bold text-lg">Connect Wallet</Text>
          </Pressable>
        )}
      </View>

      {/* Instruction text */}
      <Text className="text-base text-gray-600 dark:text-white text-center max-w-sm">
        Start customizing your app by editing{' '}
        <Text className="font-semibold text-gray-800 dark:text-white">app/index.tsx</Text>
      </Text>

      <View className="mt-10 w-full max-w-xl rounded-2xl border border-gray-300 dark:border-gray-700 p-4">
        <Text className="text-lg font-bold text-gray-900 dark:text-white mb-2">Llama In-App Test</Text>
        <Text className="text-sm text-gray-600 dark:text-gray-300 mb-1">Model: {MODEL_ID}</Text>
        <Text className="text-sm text-gray-600 dark:text-gray-300 mb-3">Prompt: {PROMPT}</Text>
        <Text className="text-sm font-medium text-gray-800 dark:text-gray-100 mb-3">Status: {status}</Text>
        {downloadPercent !== null ? (
          <View className="mb-3">
            <Text className="text-sm text-gray-700 dark:text-gray-200 mb-1">Download: {downloadPercent}%</Text>
            <View className="h-2 rounded-full bg-gray-300 dark:bg-gray-700 overflow-hidden">
              <View className="h-2 bg-emerald-500" style={{ width: `${downloadPercent}%` }} />
            </View>
          </View>
        ) : null}

        <View className="flex-row gap-3 mb-4">
          <Pressable
            onPress={() => {
              void runLlamaTest()
            }}
            disabled={isRunning}
            className={`px-4 py-3 rounded-xl ${isRunning ? 'bg-gray-400' : 'bg-emerald-600 active:bg-emerald-700'}`}
          >
            <Text className="text-white font-bold">{isRunning ? 'Running...' : 'Run Llama Test'}</Text>
          </Pressable>

          <Pressable
            onPress={() => {
              setOutput('')
              setStatus('Idle')
              setDownloadPercent(null)
            }}
            disabled={isRunning}
            className={`px-4 py-3 rounded-xl ${isRunning ? 'bg-gray-300' : 'bg-gray-600 active:bg-gray-700'}`}
          >
            <Text className="text-white font-bold">Clear Output</Text>
          </Pressable>
        </View>

        <View className="min-h-32 rounded-xl bg-gray-100 dark:bg-gray-900 p-3">
          <Text className="text-sm text-gray-800 dark:text-gray-100">{output || 'No output yet.'}</Text>
        </View>
      </View>

      <StatusBar style="auto" />
    </ScrollView>
  )
}
