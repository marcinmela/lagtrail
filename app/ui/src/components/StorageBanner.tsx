import { Alert } from '@mantine/core';
import { IconDatabaseOff } from '@tabler/icons-react';
import { useT, useTAttr } from '../i18n';
import { useShellInfo } from '../state/queries';

/** Shown above every tab when results are not being saved. */
export function StorageBanner() {
  const t = useT();
  const ta = useTAttr();
  const { data } = useShellInfo();
  const problem = data?.storageProblem;
  if (!problem) return null;
  const id =
    problem === 'newer-schema' ? 'shell-storage-newer-schema' : 'shell-storage-open-failed';
  return (
    <Alert color="red" icon={<IconDatabaseOff size={18} />} title={t(id)} mb="md">
      {ta(id, 'body')}
    </Alert>
  );
}
