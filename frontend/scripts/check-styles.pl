#!/usr/bin/env perl
# Fails if any class selector is defined in more than one stylesheet. In Create React App every
# stylesheet is global, so a second definition silently overrides the shared design system.
use strict;
use warnings;
use File::Find;

my $root = shift // 'frontend/src';
my %defined_in;

find(sub {
  return unless /\.css$/;
  my $file = $File::Find::name;
  open my $fh, '<', $_ or die "$file: $!";
  local $/;
  my $css = <$fh>;
  close $fh;
  $css =~ s{/\*.*?\*/}{}gs;
  while ($css =~ /([^{}@]+)\{/g) {
    for my $selector (split /,/, $1) {
      $selector =~ s/^\s+|\s+$//g;
      next unless $selector =~ /^\.[\w-]+(?:[.:][\w-]+)*$/;
      $defined_in{$selector}{$file} = 1;
    }
  }
}, $root);

my @conflicts = sort grep { keys %{ $defined_in{$_} } > 1 } keys %defined_in;
if (@conflicts) {
  print "Selectors defined in more than one stylesheet:\n";
  printf "  %-30s %s\n", $_, join(', ', sort keys %{ $defined_in{$_} }) for @conflicts;
  print "Shared styles belong in frontend/src/styles/components.css; give page-only classes a page prefix.\n";
  exit 1;
}
print "OK: no selector is defined in more than one stylesheet.\n";
