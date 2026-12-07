          body: JSON.stringify({
            title: newReq.title,
            description: newReq.description,
            categoryId: newReq.categoryId,
            district: newReq.district,
            budgetUgx: newReq.budgetUgx
          })
        }, user);
        if (expressRes?.id) {
          created = expressRes;
          savedOnServer = true;
        }
      } catch (err) {
        if (isClientRejectableError(err)) throw err;
      }
    }
    if (!savedOnServer) {
      await fetchD1Json('?action=push-item', {
        method: 'POST',
        body: JSON.stringify({ type: 'wanted_request', data: newReq })
      });
    }

    try {
      const stored = localStorage.getItem('findit_wanted_requests');
      const list: WantedRequest[] = stored ? JSON.parse(stored) : [];
      list.unshift(created);
      localStorage.setItem('findit_wanted_requests', JSON.stringify(list));
    } catch {}

    return created;
  },

  updateWantedRequestStatus: async (id: string, status: 'active' | 'fulfilled' | 'closed'): Promise<void> => {
    invalidateWantedCache();
    await fetchD1Json('?action=update-wanted', {
      method: 'POST',
      body: JSON.stringify({ id, status })
    });
    try {
      const stored = localStorage.getItem('findit_wanted_requests');
      if (stored) {
        const list: WantedRequest[] = JSON.parse(stored);
        localStorage.setItem('findit_wanted_requests', JSON.stringify(list.map(w => w.id === id ? { ...w, status } : w)));
      }
    } catch {}
  },

  deleteWantedRequest: async (id: string): Promise<void> => {
    invalidateWantedCache();
    await fetchD1Json(`?type=wanted_request&id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    try {
      const stored = localStorage.getItem('findit_wanted_requests');
      if (stored) {
        const list: WantedRequest[] = JSON.parse(stored);
        localStorage.setItem('findit_wanted_requests', JSON.stringify(list.filter(w => w.id !== id)));
      }
    } catch {}
  },

  // Messaging (Express + Cloudflare D1 scoped strictly per user)
  getConversations: async (user: User): Promise<Conversation[]> => {
    if (!user?.id) return [];
    let list: Conversation[] = [];
    if (!isStaticHosting() && isServerBackendAvailable) {
      try {
        list = await fetchApi<Conversation[]>('/conversations', {}, user);
      } catch {}
    }
    if (list.length === 0) {
      try {
        const res = await fetchD1Json<{ success?: boolean; conversations?: Conversation[] }>('?action=conversations');
        if (Array.isArray(res?.conversations)) {
          list = res.conversations;
        }
      } catch {}
    }
    if (list.length === 0) {
      try {
        const stored = localStorage.getItem(`findit_conversations_${user.id}`);
        if (stored) list = JSON.parse(stored);
      } catch {}
    }
    const pruned = pruneExpiredMessages(list);
    try {
      localStorage.setItem(`findit_conversations_${user.id}`, JSON.stringify(pruned));
    } catch {}
    return pruned;
  },

  getConversationById: async (conversationId: string, user: User): Promise<Conversation | null> => {
    if (!user?.id || !conversationId) return null;
    let found: Conversation | null = null;
    if (!isStaticHosting() && isServerBackendAvailable) {
      try {
        const list = await fetchApi<Conversation[]>('/conversations', {}, user);
        found = list.find(c => c.id === conversationId) || null;
      } catch {}
    }
    if (!found) {
      try {
        const res = await fetchD1Json<{ success?: boolean; conversation?: Conversation }>(
          `?action=conversation&id=${encodeURIComponent(conversationId)}`
        );
        if (res?.conversation?.id) {
          found = res.conversation;
        }
      } catch {}
    }
    if (!found) {
      try {
        const stored = localStorage.getItem(`findit_conversations_${user.id}`);
        const list: Conversation[] = stored ? JSON.parse(stored) : [];
        found = list.find(c => c.id === conversationId) || null;
      } catch {}
    }
    if (found && Array.isArray(found.messages)) {
      const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
      const now = Date.now();
      found = {
        ...found,
        messages: found.messages.filter(m => {
          const ts = m?.timestamp ? new Date(m.timestamp).getTime() : now;
          return isNaN(ts) || (now - ts <= sevenDaysMs);
        })
      };
    }
    return found;
  },

  createConversation: async (
    listingId: string,
    message: string,
    user: User,
    listingHint?: Advertisement | null
  ): Promise<Conversation> => {
    const safeMessage = sanitizePlainText(message, 2000);
    if (!isStaticHosting() && isServerBackendAvailable) {
      try {
        return await fetchApi<Conversation>('/conversations', { method: 'POST', body: JSON.stringify({ listingId, message: safeMessage }) }, user);
      } catch (err) {
        if (isClientRejectableError(err)) throw err;
      }
    }
    let listingInfo: Advertisement | null = listingHint || null;
    if (!listingInfo) {
      try {
        listingInfo = await api.getListing(listingId, user);
      } catch {}
    }
    const convId = `conv_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const msgId = `msg_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const now = new Date().toISOString();
    let newConv: Conversation = {
      id: convId,
      listingId,
      listingTitle: sanitizePlainText(listingInfo?.title || 'Ad Conversation', 160),
      listingPrice: listingInfo?.price || 0,
      sellerId: listingInfo?.sellerId || 'seller',
      sellerName: sanitizePlainText(listingInfo?.sellerName || 'Seller', 120),