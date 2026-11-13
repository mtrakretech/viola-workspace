'use client';
import { confirmDelete } from '../../lib/confirmDelete';


import { useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { Sidebar, ConversationItem } from './Sidebar';

interface SidebarWrapperProps {
  conversations: ConversationItem[];
  user: {
    name?: string | null;
    email?: string | null;
    role?: string;
  };
}

export function SidebarWrapper({ conversations: initialConversations, user }: SidebarWrapperProps) {
  const router = useRouter();
  const params = useParams();
  const currentConversationId = params?.id as string | undefined;

  const [conversations, setConversations] = useState<ConversationItem[]>(initialConversations);

  const handleNewChat = () => {
    router.push('/chat');
  };

  const handleDeleteConversation = async (id: string) => {
    if (!await confirmDelete('Are you sure you want to delete this conversation?')) return;

    try {
      const res = await fetch(`/api/conversations/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setConversations(conversations.filter((c) => c.id !== id));
        if (currentConversationId === id) {
          router.push('/chat');
        }
      }
    } catch (err) {
      console.error('Failed to delete conversation:', err);
    }
  };

  return (
    <Sidebar
      conversations={conversations}
      currentConversationId={currentConversationId}
      user={user}
      onNewChat={handleNewChat}
      onDeleteConversation={handleDeleteConversation}
    />
  );
}
