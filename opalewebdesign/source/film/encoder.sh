#!/bin/bash
# Encode les films du site : bash encoder.sh <dossier de travail> <dossier de sortie> [h264|vp9] [motif, ex. pierre]
# H.264 sans images B (décodées dans l'ordre par js/film.js), index au début, 60 images par seconde.
T=$1; M=$2; V=${3:-h264}; X=${4:-.}; mkdir -p "$M"
COUL="-colorspace bt709 -color_primaries bt709 -color_trc bt709 -pix_fmt yuv420p"
code() { [ $V = vp9 ] && echo "-c:v libvpx-vp9 -b:v 0 -crf 40 -g 300 -row-mt 1 -cpu-used 6 -strict -2" || echo "-c:v libx264 -preset slow -profile:v high -crf $1 -bf 0 -g 300 -threads 2"; }
BT="scale=out_color_matrix=bt709:out_range=tv"
# film <images> <nom> <filtre> <qualité>
film() { ffmpeg -v error -y -framerate 60 -i "$1" -vf "$3,$BT" -an $(code $4) $COUL -movflags +faststart "$M/$2.mp4"; }
# boucle <images> <nom> <filtre> <qualité> <durée> : la fin se fond dans le début
boucle() { ffmpeg -v error -y -framerate 60 -i "$1" -filter_complex "[0]$3,format=gbrp,split[a][b];[a]trim=start=0.6,setpts=PTS-STARTPTS[a];[b]trim=end=0.6,setpts=PTS-STARTPTS[b];[a][b]xfade=transition=fade:duration=0.6:offset=$(echo "$5-1.2" | bc),$BT" -an $(code $4) $COUL -movflags +faststart "$M/$2.mp4"; }
# gemme <nom> <filtre> <qualité> : aller, puis retour
gemme() { ffmpeg -v error -y -framerate 60 -start_number 1 -i "$T/bleu/hero60/%03d.png" -filter_complex "[0]trim=end_frame=181,split[a][b];[b]reverse,trim=start_frame=1:end_frame=180,setpts=PTS-STARTPTS[c];[a][c]concat,$2,$BT" -an $(code $3) $COUL -movflags +faststart "$M/$1.mp4"; }
affiche() { ffmpeg -v error -y -i "$M/$1.mp4" -frames:v 1 -quality 82 "$M/$1.webp"; }
export -f film boucle gemme code affiche; export T M V COUL BT
{ echo "film $T/fond6/%04d.jpg fond scale=1600:900:flags=lanczos 27"
  echo "film $T/fond6/%04d.jpg fond-tel crop=675:900:846:0,scale=720:960:flags=lanczos 27"
  echo "boucle $T/bleu/pierre60/%03d.png pierre null 25 8"
  echo "boucle $T/bleu/pierre60/%03d.png pierre-tel crop=838:720:442:0,scale=720:618:flags=lanczos 25 8"
  echo "gemme gemme null 24"
  echo "gemme gemme-tel crop=576:720:680:0,scale=720:900:flags=lanczos 25"
  echo "film $T/sc/mur/%04d.jpg mur null 31"
  echo "film $T/sc/mur/%04d.jpg mur-tel crop=640:800:560:0 30"
  for d in architecte bien-etre ceramique menuiserie photographe restaurant; do
    echo "boucle $T/bleu/cap6/bureau-$d/%03d.jpg cap-$d scale=960:600:flags=lanczos 27 6.6"
    echo "boucle $T/bleu/cap6/tel-$d/%03d.jpg tel-$d scale=390:844:flags=lanczos 27 6.6"; done
} | grep -E "$X" | xargs -P 3 -I{} bash -c '{}'
[ $V = h264 ] && for f in $(ls "$M" | grep -E "$X" | grep mp4); do affiche ${f%.mp4}; done
ls -l "$M" | awk '/mp4/{s+=$5; print $5,$9} END{print s}'
