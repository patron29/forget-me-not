import React, { ReactNode, ErrorInfo } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { lightColors } from '../utils/ThemeContext';
import { column } from './ui';

// Wraps ThemeProvider, so it cannot read the chosen theme and is always light.

interface ErrorBoundaryProps {
  children: ReactNode;
  fallbackMessage?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error?: Error;
}

class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: undefined };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary caught an error:', error, errorInfo);
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: undefined });
  };

  render() {
    if (this.state.hasError) {
      return (
        <View className="flex-1 justify-center p-8" style={[column, { backgroundColor: lightColors.background }]}>
          <Ionicons name="warning-outline" size={44} color={lightColors.primary} />
          <Text className="text-2xl font-bold mt-4" style={{ color: lightColors.text }}>
            Something went wrong
          </Text>
          <Text className="text-base mt-2 mb-8" style={{ color: lightColors.textSecondary }}>
            {this.props.fallbackMessage || 'An unexpected error occurred. Please try again.'}
          </Text>
          <TouchableOpacity
            className="items-center justify-center"
            style={{ minHeight: 50, borderRadius: 25, backgroundColor: lightColors.primary }}
            onPress={this.handleRetry}
            accessibilityRole="button"
          >
            <Text className="text-base font-semibold" style={{ color: lightColors.onPrimary }}>Try Again</Text>
          </TouchableOpacity>
        </View>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
