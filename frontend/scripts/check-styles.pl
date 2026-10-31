#!/usr/bin/env perl
# Fails if any class selector is defined in more than one stylesheet. In Create React App every
# stylesheet is global, so a second definition silently overrides the shared design system.
use strict;
use warnings;
use File::Find;

my $root = shift // 'frontend/src';
my %defined_in;
my @unbalanced;

find(sub {
  return unless /\.css$/;
  my $file = $File::Find::name;
  open my $fh, '<', $_ or die "$file: $!";
  local $/;
  my $css = <$fh>;
  close $fh;
  $css =~ s{/\*.*?\*/}{}gs;
  my $depth = 0;
  for my $c ($css =~ /[{}]/g) {
    $depth += $c eq '{' ? 1 : -1;
    last if $depth < 0;
  }
  push @unbalanced, $file if $depth != 0;
  while ($css =~ /([^{}@]+)\{/g) {
    for my $selector (split /,/, $1) {
      $selector =~ s/^\s+|\s+$//g;
      next unless $selector =~ /^\.[\w-]+(?:[.:][\w-]+)*$/;
      $defined_in{$selector}{$file} = 1;
    }
  }
}, $root);

if (@unbalanced) {
  print "Unbalanced { } braces (the build will fail):\n";
  print "  $_\n" for sort @unbalanced;
  exit 1;
}

my @conflicts = sort grep { keys %{ $defined_in{$_} } > 1 } keys %defined_in;
if (@conflicts) {
  print "Selectors defined in more than one stylesheet:\n";
  printf "  %-30s %s\n", $_, join(', ', sort keys %{ $defined_in{$_} }) for @conflicts;
  print "Shared styles belong in frontend/src/styles/components.css; give page-only classes a page prefix.\n";
  exit 1;
}
print "OK: braces balanced and no selector is defined in more than one stylesheet.\n";
