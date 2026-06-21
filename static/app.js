document.addEventListener('DOMContentLoaded', () => {
    // Global state
    let releaseEntries = [];
    let currentFilterCategory = 'all';
    let searchQuery = '';
    let selectedUpdateForTweet = null;

    // DOM Elements
    const themeToggleBtn = document.getElementById('theme-toggle');
    const refreshBtn = document.getElementById('refresh-btn');
    const refreshIcon = document.getElementById('refresh-icon');
    const searchInput = document.getElementById('search-input');
    const categoryChips = document.querySelectorAll('.filter-chip');
    const notesTimeline = document.getElementById('notes-timeline');
    const loadingState = document.getElementById('loading-state');
    const errorState = document.getElementById('error-state');
    const errorMessage = document.getElementById('error-message');
    const emptyState = document.getElementById('empty-state');
    const retryBtn = document.getElementById('retry-btn');
    
    // Stats elements
    const statTotal = document.getElementById('stat-total');
    const statFeatures = document.getElementById('stat-features');
    const statAnnouncements = document.getElementById('stat-announcements');
    const statLastFetched = document.getElementById('stat-last-fetched');

    // Modal elements
    const tweetModal = document.getElementById('tweet-modal');
    const modalCloseBtn = document.getElementById('modal-close-btn');
    const tweetTextArea = document.getElementById('tweet-text');
    const charCounter = document.getElementById('char-counter');
    const tweetProgressBar = document.getElementById('tweet-progress-bar');
    const tweetWarningBox = document.getElementById('tweet-warning-box');
    const copyTweetBtn = document.getElementById('copy-tweet-btn');
    const sendTweetBtn = document.getElementById('send-tweet-btn');

    // Toast
    const toast = document.getElementById('toast');

    // 1. Theme management (Persisted in localStorage)
    const savedTheme = localStorage.getItem('theme') || 'dark';
    if (savedTheme === 'light') {
        document.body.classList.remove('dark-theme');
        document.body.classList.add('light-theme');
    }

    themeToggleBtn.addEventListener('click', () => {
        if (document.body.classList.contains('dark-theme')) {
            document.body.classList.remove('dark-theme');
            document.body.classList.add('light-theme');
            localStorage.setItem('theme', 'light');
            showToast('Switched to Light Theme');
        } else {
            document.body.classList.remove('light-theme');
            document.body.classList.add('dark-theme');
            localStorage.setItem('theme', 'dark');
            showToast('Switched to Dark Theme');
        }
    });

    // 2. Fetch Release Notes from API
    async function fetchReleaseNotes() {
        showLoading(true);
        refreshIcon.classList.add('spinning');
        refreshBtn.disabled = true;

        try {
            const response = await fetch('/api/release-notes');
            const data = await response.json();

            if (data.success) {
                releaseEntries = data.entries;
                updateStats(releaseEntries);
                renderTimeline();
                showToast('Release notes successfully updated!');
                statLastFetched.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
            } else {
                showError(data.error || 'Server returned an error.');
            }
        } catch (error) {
            showError('Network error. Failed to reach the server.');
            console.error('Fetch error:', error);
        } finally {
            showLoading(false);
            refreshIcon.classList.remove('spinning');
            refreshBtn.disabled = false;
        }
    }

    // 3. UI State controls
    function showLoading(isLoading) {
        if (isLoading) {
            loadingState.classList.remove('hidden');
            errorState.classList.add('hidden');
            emptyState.classList.add('hidden');
            notesTimeline.classList.add('hidden');
        } else {
            loadingState.classList.add('hidden');
        }
    }

    function showError(msg) {
        errorState.classList.remove('hidden');
        errorMessage.textContent = msg;
        notesTimeline.classList.add('hidden');
        emptyState.classList.add('hidden');
        loadingState.classList.add('hidden');
    }

    function updateStats(entries) {
        let totalCount = 0;
        let featureCount = 0;
        let announcementCount = 0;

        entries.forEach(entry => {
            if (entry.updates && entry.updates.length > 0) {
                entry.updates.forEach(upd => {
                    totalCount++;
                    if (upd.type.toLowerCase() === 'feature') featureCount++;
                    if (upd.type.toLowerCase() === 'announcement') announcementCount++;
                });
            }
        });

        statTotal.textContent = totalCount;
        statFeatures.textContent = featureCount;
        statAnnouncements.textContent = announcementCount;
    }

    // 4. Filtering and rendering
    function renderTimeline() {
        notesTimeline.innerHTML = '';
        
        // Filter and compile updates
        let matchedCount = 0;
        
        releaseEntries.forEach(entry => {
            // Filter updates within the entry
            const filteredUpdates = entry.updates.filter(upd => {
                const categoryMatch = currentFilterCategory === 'all' || 
                                     upd.type.toLowerCase() === currentFilterCategory.toLowerCase();
                
                const searchMatch = !searchQuery || 
                                   upd.text.toLowerCase().includes(searchQuery.toLowerCase()) || 
                                   upd.type.toLowerCase().includes(searchQuery.toLowerCase()) ||
                                   entry.title.toLowerCase().includes(searchQuery.toLowerCase());
                                   
                return categoryMatch && searchMatch;
            });

            if (filteredUpdates.length > 0) {
                matchedCount += filteredUpdates.length;

                // Create Timeline Group for this date
                const groupDiv = document.createElement('div');
                groupDiv.className = 'timeline-group';

                const headerDiv = document.createElement('div');
                headerDiv.className = 'timeline-date-header';
                
                const dotSpan = document.createElement('span');
                dotSpan.className = 'timeline-dot';
                
                const dateTitle = document.createElement('h2');
                dateTitle.textContent = entry.title;

                headerDiv.appendChild(dotSpan);
                headerDiv.appendChild(dateTitle);
                groupDiv.appendChild(headerDiv);

                const cardsContainer = document.createElement('div');
                cardsContainer.className = 'timeline-cards';

                filteredUpdates.forEach(upd => {
                    const card = document.createElement('article');
                    // Add conditional classes for borders
                    const typeClass = upd.type.toLowerCase();
                    card.className = `update-card ${typeClass}-card`;

                    const cardHeader = document.createElement('header');
                    cardHeader.className = 'update-card-header';

                    const badge = document.createElement('span');
                    badge.className = 'update-badge';
                    badge.textContent = upd.type;

                    const actionsDiv = document.createElement('div');
                    actionsDiv.className = 'update-card-actions';

                    const tweetBtn = document.createElement('button');
                    tweetBtn.className = 'btn-card-action tweet-btn';
                    tweetBtn.innerHTML = '<i class="fa-brands fa-x-twitter"></i> Tweet';
                    tweetBtn.addEventListener('click', () => openTweetComposer(upd, entry));

                    actionsDiv.appendChild(tweetBtn);
                    cardHeader.appendChild(badge);
                    cardHeader.appendChild(actionsDiv);
                    card.appendChild(cardHeader);

                    const contentDiv = document.createElement('div');
                    contentDiv.className = 'update-content';
                    contentDiv.innerHTML = upd.html;
                    card.appendChild(contentDiv);

                    cardsContainer.appendChild(card);
                });

                groupDiv.appendChild(cardsContainer);
                notesTimeline.appendChild(groupDiv);
            }
        });

        // Show empty state if no matches
        if (matchedCount === 0) {
            emptyState.classList.remove('hidden');
            notesTimeline.classList.add('hidden');
        } else {
            emptyState.classList.add('hidden');
            notesTimeline.classList.remove('hidden');
        }
    }

    // 5. Toast Notifications
    function showToast(message, duration = 3000) {
        toast.textContent = message;
        toast.classList.remove('hidden');
        setTimeout(() => {
            toast.classList.add('hidden');
        }, duration);
    }

    // 6. X/Twitter Composer Modal Logic
    function openTweetComposer(update, entry) {
        selectedUpdateForTweet = { update, entry };
        
        // Generate pre-populated text
        // Crop the text nicely if it's too long, leaving space for metadata
        const typeLabel = update.type.toUpperCase();
        const dateText = entry.title;
        const link = entry.link || "https://docs.cloud.google.com/bigquery/docs/release-notes";
        
        // Standard template: "BigQuery FEATURE (June 17, 2026): [Description...] Details: [URL] #GCP #BigQuery"
        const prefix = `BigQuery ${typeLabel} (${dateText}): "`;
        const suffix = `"\n\nDetails: ${link} #GCP #BigQuery`;
        
        // Calculate max description length
        // Standard character limit is 280
        const availableLength = 280 - (prefix.length + suffix.length);
        
        let cleanedText = update.text;
        if (cleanedText.length > availableLength && availableLength > 20) {
            cleanedText = cleanedText.slice(0, availableLength - 3) + '...';
        }
        
        const fullTweetText = `${prefix}${cleanedText}${suffix}`;
        tweetTextArea.value = fullTweetText;
        
        updateCharCount();
        tweetModal.classList.remove('hidden');
        // Prevent body scrolling
        document.body.style.overflow = 'hidden';
    }

    function closeTweetComposer() {
        tweetModal.classList.add('hidden');
        document.body.style.overflow = '';
        selectedUpdateForTweet = null;
    }

    function updateCharCount() {
        const text = tweetTextArea.value;
        const len = text.length;
        charCounter.textContent = `${len} / 280`;

        // Calculate progress percentage
        const percent = Math.min((len / 280) * 100, 100);
        tweetProgressBar.style.width = `${percent}%`;

        // Warning thresholds
        if (len > 280) {
            charCounter.className = 'danger';
            tweetProgressBar.className = 'progress-bar danger';
            tweetWarningBox.classList.remove('hidden');
        } else if (len > 250) {
            charCounter.className = 'warning';
            tweetProgressBar.className = 'progress-bar warning';
            tweetWarningBox.classList.add('hidden');
        } else {
            charCounter.className = '';
            tweetProgressBar.className = 'progress-bar';
            tweetWarningBox.classList.add('hidden');
        }
    }

    // Modal Action Handlers
    modalCloseBtn.addEventListener('click', closeTweetComposer);
    
    // Close modal on backdrop click
    tweetModal.addEventListener('click', (e) => {
        if (e.target === tweetModal) {
            closeTweetComposer();
        }
    });

    tweetTextArea.addEventListener('input', updateCharCount);

    copyTweetBtn.addEventListener('click', () => {
        const textToCopy = tweetTextArea.value;
        navigator.clipboard.writeText(textToCopy)
            .then(() => {
                showToast('Tweet copied to clipboard!');
            })
            .catch(err => {
                console.error('Failed to copy text: ', err);
                showToast('Failed to copy to clipboard.');
            });
    });

    sendTweetBtn.addEventListener('click', () => {
        const tweetText = tweetTextArea.value;
        const twitterIntentUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(tweetText)}`;
        window.open(twitterIntentUrl, '_blank');
        closeTweetComposer();
        showToast('Redirected to share on X/Twitter!');
    });

    // 7. Event Listeners for Filters & Refresh
    refreshBtn.addEventListener('click', fetchReleaseNotes);
    retryBtn.addEventListener('click', fetchReleaseNotes);

    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value;
        renderTimeline();
    });

    categoryChips.forEach(chip => {
        chip.addEventListener('click', (e) => {
            categoryChips.forEach(c => c.classList.remove('active'));
            const clickedChip = e.currentTarget;
            clickedChip.classList.add('active');
            
            currentFilterCategory = clickedChip.getAttribute('data-category');
            renderTimeline();
        });
    });

    // Start by fetching data
    fetchReleaseNotes();
});
