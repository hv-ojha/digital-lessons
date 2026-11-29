import { Notice } from '@/components/notice';

export default function NotFound() {
  return <Notice mood="sad" title="No such address" text="This page or lesson does not exist, or it has been removed." />;
}
