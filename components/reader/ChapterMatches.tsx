import { DownOutlined, UpOutlined } from '@ant-design/icons';
import { Button } from 'antd';
import { useEffect, useState } from 'react';
import { clearMatches, markArticle } from './readerMatches';

interface Props {
  articleId: string;
  keyword: string;
}

export default function ChapterMatches({ articleId, keyword }: Props) {
  const [groups, setGroups] = useState<HTMLElement[][]>([]);
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    const article = document.getElementById(articleId);
    if (!article) return;
    const matches = markArticle(article, keyword);
    setGroups(matches);
    setCurrent(0);
    return () => clearMatches(matches);
  }, [articleId, keyword]);

  useEffect(() => {
    const group = groups[current];
    if (!group) return;
    for (const mark of group) mark.classList.add('is-current');
    group[0].scrollIntoView({ block: 'center', inline: 'nearest' });
    return () => {
      for (const mark of group) mark.classList.remove('is-current');
    };
  }, [groups, current]);

  if (!groups.length) return null;
  return (
    <div className="doc-reader-match-nav">
      <span aria-live="polite">{current + 1} / {groups.length}</span>
      <Button size="small" type="text" aria-label="上一个命中" icon={<UpOutlined />} disabled={groups.length === 1}
        onClick={() => setCurrent((current + groups.length - 1) % groups.length)} />
      <Button size="small" type="text" aria-label="下一个命中" icon={<DownOutlined />} disabled={groups.length === 1}
        onClick={() => setCurrent((current + 1) % groups.length)} />
    </div>
  );
}
