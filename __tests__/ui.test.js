import React from 'react';
import { renderWithProviders as render, fireEvent } from '../src/test-utils';
import { EmptyState, Button } from '../src/components/ui';

describe('UI primitives', () => {
  it('EmptyState renders title, message and hint', () => {
    const { getByText } = render(
      <EmptyState title="Nothing here" message="Add one" hint="Tip" />
    );
    expect(getByText('Nothing here')).toBeTruthy();
    expect(getByText('Add one')).toBeTruthy();
    expect(getByText('Tip')).toBeTruthy();
  });

  it('Button fires onPress when enabled', () => {
    const onPress = jest.fn();
    const { getByText } = render(
      <Button label="Save" onPress={onPress} />
    );
    fireEvent.press(getByText('Save'));
    expect(onPress).toHaveBeenCalled();
  });
});
