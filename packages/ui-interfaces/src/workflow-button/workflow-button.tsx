import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Button,
  Menu,
  Group,
  Text,
  Loader,
  Alert,
  Badge,
  Tooltip,
} from '@mantine/core';
import {
  IconChevronDown,
  IconArrowRight,
  IconAlertCircle,
} from '@tabler/icons-react';
import { useBuildpadTranslations } from '@buildpad/services';
import { useWorkflow } from './use-workflow';
import type { WorkflowButtonProps, CommandOption } from './types';

/**
 * WorkflowButton Interface Component
 *
 * A comprehensive workflow state button with transition capabilities.
 * Displays current state and provides a dropdown menu for available transitions.
 *
 * Features:
 * - Automatic workflow instance fetching
 * - Policy-based command filtering
 * - Transition execution with state refresh
 * - Support for versioned content
 *
 * @example
 * ```tsx
 * <WorkflowButton
 *   itemId="article-123"
 *   collection="articles"
 *   onChange={(value) => console.log('New state:', value)}
 *   onTransition={() => console.log('Transition complete')}
 * />
 * ```
 */
export function WorkflowButton({
  disabled = false,
  readOnly = false,
  error,
  placeholder,
  choices = [],
  alwaysVisible = true,
  workflowField = 'status',
  itemId,
  primaryKey,
  collection,
  versionKey,
  translationId,
  onChange,
  onTransition,
  translations,
}: WorkflowButtonProps) {
  // Dictionary strings; the `placeholder` prop wins over both the
  // `translations` prop and the provider dictionary.
  const t = useBuildpadTranslations((d) => d.interfaces.workflowButton, translations, { placeholder });

  // Use workflow hook (its default fetch client carries the dictionary's HTTP
  // error message, so no separate client is needed here)
  const {
    workflowInstance,
    commands: contextCommands,
    errorMessage,
    loading,
    executeTransition,
  } = useWorkflow({
    // A form passes the record's key as `primaryKey` (see WorkflowButtonProps).
    // Reading `itemId` alone left the hook with no id inside a form, so an
    // existing item looked new: no current state and no transitions.
    itemId: itemId ?? primaryKey,
    collection,
    versionKey,
    translationId,
    translations,
  });

  const [currentState, setCurrentState] = useState<CommandOption | null>(null);
  const [transitioning, setTransitioning] = useState(false);
  const [menuOpened, setMenuOpened] = useState(false);
  const [terminated, setTerminated] = useState(false);

  // Combined commands from workflow context + additional choices
  const commands = useMemo(() => {
    if (!choices?.length) {
      return [...contextCommands];
    }
    return [...contextCommands, ...choices];
  }, [contextCommands, choices]);

  // Update current state when workflow instance changes
  useEffect(() => {
    if (workflowInstance) {
      setCurrentState({
        text: workflowInstance.current_state || t.unknownCurrentState,
        value: workflowInstance.current_state || '',
        command: '',
        nextState: '',
      });
      setTerminated(workflowInstance.terminated || false);
    } else {
      setCurrentState(null);
      setTerminated(false);
    }
  }, [workflowInstance, t]);

  // Handle transition selection
  const handleSelection = useCallback(
    async (selectedCommand: string | number) => {
      if (disabled || readOnly) return;
      setTransitioning(true);
      setMenuOpened(false);

      try {
        await executeTransition(selectedCommand, workflowField);

        // Call callbacks
        onChange?.(String(selectedCommand));
        onTransition?.();
      } catch (err) {
        console.error('Failed to perform action:', err);
      } finally {
        setTransitioning(false);
      }
    },
    [executeTransition, workflowField, onChange, onTransition, disabled, readOnly]
  );

  const errorText = error ? (
    <Text size="xs" c="red" role="alert" data-testid="workflow-button-error">
      {error}
    </Text>
  ) : null;

  if (loading) {
    return (
      <div>
        <Group gap="xs">
          <Loader size="sm" />
          <Text size="sm" c="dimmed">
            {t.loading}
          </Text>
        </Group>
        {errorText}
      </div>
    );
  }

  // Hide if not always visible and no workflow instance exists
  if (!alwaysVisible && !workflowInstance) {
    return errorText;
  }

  // Hide if not always visible and terminated
  if (!alwaysVisible && currentState && terminated) {
    return errorText;
  }

  return (
    <div>
      <Group gap="sm" mb={errorMessage ? 'sm' : 0}>
        {workflowInstance ? (
          <Tooltip
            label={t.unsavedEditsTooltip}
            disabled={!disabled}
            withArrow
          >
            <div>
              <Menu
                opened={menuOpened}
                onChange={setMenuOpened}
                shadow="md"
                width={320}
              >
                <Menu.Target>
                  <Button
                    disabled={disabled || readOnly || transitioning || commands.length === 0}
                    rightSection={
                      commands.length > 0 && !transitioning ? (
                        <IconChevronDown size={16} />
                      ) : null
                    }
                    loading={transitioning}
                    style={{ minWidth: 180 }}
                  >
                    {transitioning ? t.processing : currentState?.text || t.placeholder}
                  </Button>
                </Menu.Target>

                {commands.length > 0 && (
                  <Menu.Dropdown>
                    {commands.map((command) => (
                      <Menu.Item
                        key={String(command.value)}
                        onClick={() => handleSelection(command.value)}
                        rightSection={
                          <Group gap="xs">
                            <IconArrowRight size={14} />
                            <Badge size="sm" variant="light">
                              {command.nextState}
                            </Badge>
                          </Group>
                        }
                      >
                        <Text fw={500}>{command.command}</Text>
                      </Menu.Item>
                    ))}
                  </Menu.Dropdown>
                )}
              </Menu>
            </div>
          </Tooltip>
        ) : (
          <Text size="sm" c="dimmed">
            {t.placeholder}
          </Text>
        )}
      </Group>

      {errorMessage && (
        <Alert
          color="red"
          icon={<IconAlertCircle size={16} />}
          mt="sm"
        >
          {errorMessage}
        </Alert>
      )}

      {errorText}
    </div>
  );
}

export default WorkflowButton;
