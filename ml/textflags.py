# Story-text features that the browser can compute exactly (mirrored in site/js/model.js via model.json "text_flags").
# Rules for parity with JS: lowercase the text, then plain ASCII substring alternations (no \b, no \w, no \d),
# plus one CJK range. (A phone-number flag was dropped: 0 of 14,993 stories matched, numbers are scrubbed in the data.) Python str.lower() and JS toLowerCase() agree on these characters.
import re
import pandas as pd

TEXT_FLAGS = [  # [feature name, regex on lowercased story] English + Malay (BM); one CJK flag
    ['kw_vacc', 'vaccin|vaksin|suntik'],
    ['kw_steril', 'spay|neuter|steril|mandul'],
    ['kw_toilet', 'litter|toilet|tandas|potty|pasir'],
    ['kw_friendly', 'friendly|manja|playful|jinak|loving|affection|cute|comel|gentle'],
    ['kw_urgent', 'urgent|segera|asap|desperate|kesian|please help|tolong'],
    ['kw_sick', 'sick|injur|blind|buta|sakit|cedera|tumor|tumour|skin|kurap|parvo|fractur|paraly|lumpuh|limp'],
    ['kw_stray', 'abandon|dump|dibuang|stray|terbiar|found'],
    ['kw_free', 'free|percuma'],
    ['kw_contact', 'call|whatsapp|whatapp|sms|contact|hubungi|pm me|text me'],
    ['kw_young', 'puppy|puppies|kitten|anak anjing|anak kucing'],
    ['kw_malay', 'yang |untuk |sangat|kucing|anjing|sihat|dengan '],
    ['has_cjk', '[一-鿿]'],
]
_RX = [(n, re.compile(p)) for n, p in TEXT_FLAGS]


def text_flags(desc: pd.Series) -> pd.DataFrame:
    s = desc.fillna('').astype(str).str.lower()
    o = pd.DataFrame(index=desc.index)
    for n, rx in _RX:
        o[n] = s.map(lambda x, rx=rx: 1 if rx.search(x) else 0)
    return o
